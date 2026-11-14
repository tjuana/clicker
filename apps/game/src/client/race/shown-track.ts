/**
 * The road to draw. The room's setting can change while a finished race is still on screen (the
 * rules allow `setTrack` in `results`), so the setting says what the next race will be, not what
 * the cars drove on. The race model carries the track of the race being shown.
 */
export function shownTrack(
  model: { track: string } | null,
  setting: string | undefined,
): string | undefined {
  return model?.track ?? setting;
}
