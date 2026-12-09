"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { parseMidiMessage, type MidiNoteEvent } from "@/lib/piano/midi";

export type MidiStatus =
  /** Nothing asked yet: show the connect button. */
  | "idle"
  /** The browser is asking for permission. */
  | "requesting"
  /** Permission given; `inputs` lists what is plugged in (possibly nothing). */
  | "ready"
  /** The permission was refused or the request failed. */
  | "denied"
  /** No Web MIDI in this browser (Safari, every browser on iOS). */
  | "unsupported";

export interface MidiDevice {
  id: string;
  name: string;
}

export interface MidiInput {
  status: MidiStatus;
  inputs: MidiDevice[];
  /** Ask for access. Call it from a click: browsers want a gesture before the permission prompt. */
  connect: () => Promise<void>;
}

const subscribeNever = () => () => {};
const midiSupported = () => typeof navigator.requestMIDIAccess === "function";

function connectedInputs(access: MIDIAccess): MIDIInput[] {
  const list: MIDIInput[] = [];
  access.inputs.forEach((input) => {
    if (input.state === "connected") list.push(input);
  });
  return list;
}

const describeInputs = (access: MIDIAccess): MidiDevice[] =>
  connectedInputs(access).map((input) => ({ id: input.id, name: input.name || input.manufacturer || input.id }));

/**
 * Notes from any MIDI keyboard plugged into the computer. Access is asked on demand, except
 * when the permission was already given on an earlier visit, in which case it reconnects alone.
 * Keyboards plugged in or out later are picked up as they come and go.
 * With `auto` off it never connects on its own, for a page where the keyboard may have no use.
 */
export function useMidiInput(onNote: (event: MidiNoteEvent) => void, auto = true): MidiInput {
  // The server can't know, so it assumes support and the message appears after hydration.
  const supported = useSyncExternalStore(subscribeNever, midiSupported, () => true);
  const [access, setAccess] = useState<MIDIAccess | null>(null);
  const [status, setStatus] = useState<Exclude<MidiStatus, "unsupported">>("idle");
  const [inputs, setInputs] = useState<MidiDevice[]>([]);
  const onNoteRef = useRef(onNote);

  useEffect(() => {
    onNoteRef.current = onNote;
  }, [onNote]);

  const connect = async () => {
    if (!midiSupported()) return;
    setStatus("requesting");
    try {
      const granted = await navigator.requestMIDIAccess();
      setAccess(granted);
      setInputs(describeInputs(granted));
      setStatus("ready");
    } catch {
      setStatus("denied");
    }
  };

  // Permission from an earlier visit: no prompt will show, so connect without waiting for a click.
  useEffect(() => {
    if (!auto || !midiSupported() || !navigator.permissions) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: "midi" as PermissionName })
      .then(async (permission) => {
        if (permission.state !== "granted" || cancelled) return;
        const granted = await navigator.requestMIDIAccess();
        if (cancelled) return;
        setAccess(granted);
        setInputs(describeInputs(granted));
        setStatus("ready");
      })
      .catch(() => {
        // Browsers that can't be asked about "midi" just keep the button.
      });
    return () => {
      cancelled = true;
    };
  }, [auto]);

  useEffect(() => {
    if (!access) return;
    const listening = new Set<MIDIInput>();
    const onMessage = (event: MIDIMessageEvent) => {
      const note = parseMidiMessage(event.data);
      if (note) onNoteRef.current(note);
    };
    const listen = () => {
      for (const input of connectedInputs(access)) {
        if (listening.has(input)) continue;
        listening.add(input);
        input.addEventListener("midimessage", onMessage);
        // Only assigning `onmidimessage` opens a port implicitly; a listener needs it opened.
        void input.open().catch(() => {});
      }
    };
    const onStateChange = () => {
      listen();
      setInputs(describeInputs(access));
    };
    listen();
    access.addEventListener("statechange", onStateChange);
    return () => {
      access.removeEventListener("statechange", onStateChange);
      listening.forEach((input) => input.removeEventListener("midimessage", onMessage));
    };
  }, [access]);

  return { status: supported ? status : "unsupported", inputs, connect };
}
