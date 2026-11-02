import * as Tone from "tone";
import { getMasterVolume, levelToDb, subscribeMasterVolume } from "./master";

let bound = false;

function apply() {
  const { level, muted } = getMasterVolume();
  const destination = Tone.getDestination();
  destination.mute = muted || level <= 0.001;
  if (!destination.mute) destination.volume.rampTo(levelToDb(level), 0.05);
}

/** Make Tone's output follow the app-wide volume. Safe to call many times. */
export function bindMasterVolume() {
  apply();
  if (bound) return;
  bound = true;
  subscribeMasterVolume(apply);
}
