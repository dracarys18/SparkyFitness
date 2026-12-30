import type { TFunction } from 'i18next';
import {
  isPassiveEntry,
  type ExerciseSessionResponse,
} from '@workspace/shared';
import type { WatchLastWorkoutPayload } from '../../modules/watch-connectivity';
import { getSessionCalories, getWorkoutSummary } from './workoutSession';

/** History page size when looking for the newest workout. */
export const WATCH_LAST_WORKOUT_PAGE_SIZE = 20;
/**
 * Pages to walk while the newest history rows are device daily summaries
 * ("Active Calories"), so an older real workout is still found.
 */
export const WATCH_LAST_WORKOUT_MAX_PAGES = 5;

function calendarDay(value: string | null | undefined): string | null {
  const day = value?.trim().slice(0, 10);
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

function wallTime(value: string | null | undefined): string | null {
  const time = value?.trim().slice(0, 5);
  return time && /^\d{2}:\d{2}$/.test(time) ? time : null;
}

function sessionDay(session: ExerciseSessionResponse): string | null {
  const exercises = session.type === 'preset' ? session.exercises : [session];
  return calendarDay(
    session.entry_date ?? exercises.find((e) => e.entry_date)?.entry_date
  );
}

/**
 * True when a history session is a workout the Last Workout complication can
 * show: not a device's daily summary ("Active Calories", steps), a real length
 * and a usable calendar day.
 */
export function isWatchWorkoutSession(
  session: ExerciseSessionResponse
): boolean {
  const name =
    session.type === 'preset'
      ? session.name
      : (session.name ?? session.exercise_snapshot?.name ?? null);
  const durationMinutes =
    session.type === 'preset'
      ? session.total_duration_minutes
      : session.duration_minutes;
  return (
    !isPassiveEntry({ name, durationMinutes }) && sessionDay(session) !== null
  );
}

/** The newest real workout in a newest-first history page, if one is there. */
export function pickWatchLastWorkoutSession(
  sessions: ExerciseSessionResponse[]
): ExerciseSessionResponse | null {
  return sessions.find(isWatchWorkoutSession) ?? null;
}

/**
 * The watch's Last Workout complication payload from the newest exercise
 * history session. Returns null when the session carries neither a name nor a
 * date, so the caller can send a known "no workout" rather than a blank row.
 */
export function toWatchLastWorkout(
  session: ExerciseSessionResponse,
  t: TFunction
): WatchLastWorkoutPayload | null {
  const summary = getWorkoutSummary(session, t);
  const name = summary.name.trim();
  const exercises = session.type === 'preset' ? session.exercises : [session];
  const day = sessionDay(session);
  if (!name || !day) return null;

  const time = wallTime(
    session.type === 'preset'
      ? exercises.find((e) => wallTime(e.entry_time))?.entry_time
      : session.entry_time
  );

  let distanceKm = 0;
  const heartRates: number[] = [];
  for (const entry of exercises) {
    const distance = Number(entry.distance);
    if (Number.isFinite(distance) && distance > 0) distanceKm += distance;
    const heartRate = Number(entry.avg_heart_rate);
    if (Number.isFinite(heartRate) && heartRate > 0) heartRates.push(heartRate);
  }
  const avgHeartRate =
    heartRates.length > 0
      ? Math.round(
          heartRates.reduce((sum, value) => sum + value, 0) / heartRates.length
        )
      : null;

  return {
    name,
    day,
    ...(time ? { time } : {}),
    durationMinutes: Math.max(0, Math.round(Number(summary.duration) || 0)),
    calories: Math.max(0, Math.round(Number(getSessionCalories(session)) || 0)),
    ...(distanceKm > 0 ? { distanceKm } : {}),
    ...(avgHeartRate != null ? { avgHeartRate } : {}),
  };
}
