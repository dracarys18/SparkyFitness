import type { TFunction } from 'i18next';
import type { ExerciseSessionResponse } from '@workspace/shared';
import {
  isWatchWorkoutSession,
  pickWatchLastWorkoutSession,
  toWatchLastWorkout,
} from '../../src/utils/watchLastWorkout';

const t = ((key: string, options?: { defaultValue?: string }) =>
  options?.defaultValue ?? key) as TFunction;

describe('toWatchLastWorkout', () => {
  it('builds a workout payload from an individual history session', () => {
    const session = {
      type: 'individual',
      id: 'entry-1',
      name: 'Morning Walk',
      entry_date: '2026-12-27',
      entry_time: '10:40:00',
      duration_minutes: 42.4,
      calories_burned: 310.2,
      calories_applied: null,
      distance: 3.214,
      avg_heart_rate: 128,
      exercise_snapshot: { name: 'Morning Walk' },
    } as unknown as ExerciseSessionResponse;

    expect(toWatchLastWorkout(session, t)).toEqual({
      name: 'Morning Walk',
      day: '2026-12-27',
      time: '10:40',
      durationMinutes: 42,
      calories: 310,
      distanceKm: 3.214,
      avgHeartRate: 128,
    });
  });

  it('sums a preset session distance and averages heart rate', () => {
    const session = {
      type: 'preset',
      id: 'session-1',
      name: 'Push Day',
      entry_date: '2026-12-26',
      total_duration_minutes: 65,
      exercises: [
        {
          entry_date: '2026-12-26',
          entry_time: '18:15:00',
          distance: 1.5,
          avg_heart_rate: 120,
          calories_burned: 200,
          calories_applied: null,
        },
        {
          entry_date: '2026-12-26',
          distance: 0.5,
          avg_heart_rate: 140,
          calories_burned: 150,
          calories_applied: 130,
        },
      ],
    } as unknown as ExerciseSessionResponse;

    expect(toWatchLastWorkout(session, t)).toEqual({
      name: 'Push Day',
      day: '2026-12-26',
      time: '18:15',
      durationMinutes: 65,
      calories: 330,
      distanceKm: 2,
      avgHeartRate: 130,
    });
  });

  it('returns null when the session has no usable calendar day', () => {
    const session = {
      type: 'individual',
      id: 'entry-2',
      name: 'Quick stretch',
      entry_date: null,
      duration_minutes: 5,
      calories_burned: 10,
      exercise_snapshot: { name: 'Quick stretch' },
    } as unknown as ExerciseSessionResponse;

    expect(toWatchLastWorkout(session, t)).toBeNull();
  });

  it('skips device daily summaries and empty entries when picking the newest workout', () => {
    const activeCalories = {
      type: 'individual',
      id: 'daily-energy',
      name: 'Active Calories',
      entry_date: '2026-12-28',
      duration_minutes: 0,
      calories_burned: 450,
      exercise_snapshot: { name: 'Active Calories' },
    } as unknown as ExerciseSessionResponse;
    const quickEntry = {
      type: 'individual',
      id: 'quick',
      name: 'Stretch',
      entry_date: '2026-12-27',
      duration_minutes: 0,
      calories_burned: 5,
      exercise_snapshot: { name: 'Stretch' },
    } as unknown as ExerciseSessionResponse;
    const workout = {
      type: 'individual',
      id: 'run-1',
      name: 'Morning Run',
      entry_date: '2026-12-26',
      duration_minutes: 32,
      calories_burned: 280,
      exercise_snapshot: { name: 'Morning Run' },
    } as unknown as ExerciseSessionResponse;

    expect(isWatchWorkoutSession(activeCalories)).toBe(false);
    expect(isWatchWorkoutSession(quickEntry)).toBe(false);
    expect(isWatchWorkoutSession(workout)).toBe(true);
    expect(
      pickWatchLastWorkoutSession([activeCalories, quickEntry, workout])
    ).toBe(workout);
    expect(pickWatchLastWorkoutSession([activeCalories])).toBeNull();
  });
});
