import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const data = input as Record<string, unknown>;
  const userId = typeof data.userId === 'string' ? data.userId : '';
  const teamId = typeof data.teamId === 'string' ? data.teamId : '';
  const type = typeof data.type === 'string' ? data.type.trim() : '';
  const minutes = typeof data.minutes === 'number' ? data.minutes : Number.NaN;

  if (
    !userId ||
    !teamId ||
    !type ||
    !Number.isFinite(minutes) ||
    minutes < 1 ||
    !Activity.db.base.Types.ObjectId.isValid(userId) ||
    !Activity.db.base.Types.ObjectId.isValid(teamId)
  ) {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id').lean(),
    Team.findById(teamId).select('_id').lean(),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('User or team not found'), { status: 404 });
  }

  try {
    return await Activity.create({
      user: userId,
      team: teamId,
      type,
      minutes,
      points: minutes,
      occurredAt: new Date(),
    });
  } catch (error) {
    if (error instanceof Error) {
      throw Object.assign(error, { status: 400 });
    }
    throw error;
  }
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid team'), { status: 400 });
  }

  const data = input as Record<string, unknown>;
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const mascot = typeof data.mascot === 'string' ? data.mascot.trim() : '';
  const submittedMembers = data.members === undefined ? [] : data.members;

  if (!name) {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }
  if (!mascot) {
    throw Object.assign(new Error('Team mascot is required'), { status: 400 });
  }
  if (!Array.isArray(submittedMembers)) {
    throw Object.assign(new Error('Team members must be an array'), { status: 400 });
  }

  const members = submittedMembers as unknown[];
  if (
    members.some(
      (memberId) =>
        typeof memberId !== 'string' ||
        !mongoose.Types.ObjectId.isValid(memberId),
    )
  ) {
    throw Object.assign(new Error('Invalid team member'), { status: 400 });
  }

  const memberIds = members as string[];
  const existingMembers = await User.find({
    _id: { $in: memberIds },
  }).select('_id').lean();
  if (existingMembers.length !== memberIds.length) {
    throw Object.assign(new Error('Team member not found'), { status: 404 });
  }

  try {
    const team = await Team.create({ name, mascot, members: memberIds });
    if (memberIds.length > 0) {
      await User.updateMany(
        { _id: { $in: memberIds } },
        { $set: { team: team._id } },
      );
    }
    return team;
  } catch (error) {
    if (error instanceof Error) {
      throw Object.assign(error, { status: 400 });
    }
    throw error;
  }
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
    { $sort: { totalPoints: -1 } },
    {
      $lookup: {
        from: Team.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'team',
      },
    },
  ]);

  return totals
    .filter((entry) => Array.isArray(entry.team) && entry.team.length > 0)
    .map((entry, index) => ({
      teamName: entry.team[0].name,
      totalPoints: entry.totalPoints,
      rank: index + 1,
    }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const goal = typeof user.fitnessGoal === 'string'
    ? user.fitnessGoal.toLowerCase()
    : '';
  const activityType = typeof recentActivity?.type === 'string'
    ? recentActivity.type.toLowerCase()
    : '';

  let focus = goal;
  let reason = `Matches your ${goal || 'fitness'} goal`;

  if (activityType === 'run') {
    focus = 'endurance';
    reason = 'Matches your recent run activity and endurance goal';
  } else if (activityType === 'strength') {
    focus = 'strength';
    reason = 'Matches your recent strength activity';
  } else if (activityType) {
    focus = goal;
    reason = `Matches your recent ${activityType} activity`;
  }

  const suggested = await Workout.findOne({ focus }).lean();
  if (suggested) {
    return [{ ...suggested, reason }];
  }

  const fallback = await Workout.findOne().lean();
  return fallback
    ? [{ ...fallback, reason: reason || 'Matches your recent activity pattern' }]
    : [];
}

export { User };
