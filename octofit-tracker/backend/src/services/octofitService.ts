import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError('Activity data is required', 400);

  const userId = input.userId;
  const teamId = input.teamId;
  const type = typeof input.type === 'string' ? input.type.trim() : '';
  const minutes = input.minutes;
  if (typeof userId !== 'string' || typeof teamId !== 'string' || !type ||
      typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw httpError('userId, teamId, type, and positive minutes are required', 400);
  }
  if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(teamId)) {
    throw httpError('Invalid user or team ID', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw httpError('User not found', 404);
  if (!team) throw httpError('Team not found', 404);

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw httpError('Team data is required', 400);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) throw httpError('Team name is required', 400);
  const mascot = typeof input.mascot === 'string' ? input.mascot.trim() : '';
  if (!mascot) throw httpError('Team mascot is required', 400);

  const members = Array.isArray(input.members) ? input.members : [];
  for (const member of members) {
    if (typeof member !== 'string' || !mongoose.Types.ObjectId.isValid(member)) {
      throw httpError('Team members must contain valid user IDs', 400);
    }
  }
  const team = await Team.create({ name, mascot, members });
  return team.toObject();
}

export async function getLeaderboard() {
  const activities = await Activity.find().lean();
  const teams = await Team.find().lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));
  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }

  return [...totals.entries()]
    .filter(([teamId]) => teamNames.has(teamId))
    .map(([teamId, totalPoints]) => ({ teamName: teamNames.get(teamId), totalPoints }))
    .sort((left, right) => right.totalPoints - left.totalPoints ||
      String(left.teamName).localeCompare(String(right.teamName)))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError('User not found', 404);

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const focus = user.fitnessGoal || recentActivity?.type;
  const workouts = await Workout.find().lean();
  const matching = workouts.filter((workout) =>
    typeof focus === 'string' && workout.focus.toLowerCase() === focus.toLowerCase(),
  );
  const ordered = matching.length > 0 ? matching : workouts;

  return ordered.map((workout) => ({
    ...workout,
    reason: `Matches ${user.name}'s ${focus ? `${focus} goal or recent activity` : 'activity history'}.`,
  })).sort((left, right) => {
    const leftMatch = left.focus.toLowerCase() === focus?.toLowerCase();
    const rightMatch = right.focus.toLowerCase() === focus?.toLowerCase();
    return Number(rightMatch) - Number(leftMatch);
  });
}

export { User };
