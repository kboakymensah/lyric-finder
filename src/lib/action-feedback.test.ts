import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Vibration: { vibrate: vi.fn() } }));

import { feedbackPatternFor, provideActionFeedback } from './action-feedback';

describe('provideActionFeedback', () => {
  it('uses a cheerful double-pulse after a saved-library action', () => {
    const vibrate = vi.fn();

    provideActionFeedback('saved', vibrate);

    expect(vibrate).toHaveBeenCalledWith([0, 18, 55, 32]);
  });

  it('uses a brief click-like feedback pattern after an item is removed', () => {
    expect(feedbackPatternFor('removed')).toBe(8);
  });
});
