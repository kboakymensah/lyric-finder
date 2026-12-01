import { Vibration } from 'react-native';

export type ActionFeedbackKind = 'saved' | 'removed';
type VibrationPattern = number | number[];

export function feedbackPatternFor(kind: ActionFeedbackKind): VibrationPattern {
  return kind === 'saved' ? [0, 18, 55, 32] : 8;
}

/** A short, native tactile acknowledgement for save, remove, favorite, and playlist actions. */
export function provideActionFeedback(
  kind: ActionFeedbackKind = 'saved',
  vibrate: (pattern: VibrationPattern) => void = Vibration.vibrate,
) {
  vibrate(feedbackPatternFor(kind));
}
