export type MuscleGroup =
  | 'Chest'
  | 'Triceps'
  | 'Biceps'
  | 'Back'
  | 'Legs'
  | 'Calf'
  | 'Glutes'
  | 'Abs'
  | 'Lats'
  | 'Traps';

export type TrainingTrack = 'Home' | 'Cardio' | 'Full Body Heavy';

export interface ExerciseGuide {
  id: string;
  muscle: MuscleGroup;
  track: TrainingTrack;
  name: string;
  setsReps: string;
  rest: string;
  cue: string;
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Triceps',
  'Biceps',
  'Back',
  'Legs',
  'Calf',
  'Glutes',
  'Abs',
  'Lats',
  'Traps',
];

export const TRAINING_TRACKS: TrainingTrack[] = ['Full Body Heavy', 'Home', 'Cardio'];

export const TRAINING_GUIDE_EXERCISES: ExerciseGuide[] = [
  // Chest
  { id: 'ch-1', muscle: 'Chest', track: 'Full Body Heavy', name: 'Barbell Bench Press', setsReps: '4 sets × 6–8 reps', rest: '120s', cue: 'Retract shoulder blades, drive feet into the floor, touch mid-chest cleanly.' },
  { id: 'ch-2', muscle: 'Chest', track: 'Home', name: 'Incline & Decline Push-Up Superset', setsReps: '4 sets × 15 reps', rest: '60s', cue: 'Keep core braced in a rigid plank; lower chest to 2 cm above floor.' },
  { id: 'ch-3', muscle: 'Chest', track: 'Cardio', name: 'Plyometric Clap Push-Ups', setsReps: '3 sets × 10 reps', rest: '45s', cue: 'Explode off the floor and absorb impact softly with bent elbows.' },

  // Triceps
  { id: 'tr-1', muscle: 'Triceps', track: 'Full Body Heavy', name: 'Weighted Parallel Bar Dips', setsReps: '4 sets × 8–10 reps', rest: '90s', cue: 'Stay upright to bias triceps; lower until upper arms hit parallel.' },
  { id: 'tr-2', muscle: 'Triceps', track: 'Home', name: 'Diamond Push-Ups', setsReps: '3 sets × 12–15 reps', rest: '60s', cue: 'Keep elbows tucked close to ribs throughout every rep.' },
  { id: 'tr-3', muscle: 'Triceps', track: 'Cardio', name: 'Battle Rope Slam + Dip Circuit', setsReps: '4 rounds × 30s', rest: '30s', cue: 'Fast alternating waves immediately followed by crisp bench dips.' },

  // Biceps
  { id: 'bi-1', muscle: 'Biceps', track: 'Full Body Heavy', name: 'EZ-Bar Strict Preacher Curl', setsReps: '4 sets × 8–10 reps', rest: '90s', cue: 'Control the 3-second eccentric; zero torso swing.' },
  { id: 'bi-2', muscle: 'Biceps', track: 'Home', name: 'Backpack / Band Hammer Curls', setsReps: '3 sets × 15 reps', rest: '45s', cue: 'Keep palms neutral and squeeze peak contraction for 1 full second.' },
  { id: 'bi-3', muscle: 'Biceps', track: 'Cardio', name: 'Rowing Machine Sprint Intervals', setsReps: '6 rounds × 250m', rest: '45s', cue: 'Drive legs first, finish with strong arm pull to sternum.' },

  // Back
  { id: 'bk-1', muscle: 'Back', track: 'Full Body Heavy', name: 'Conventional Barbell Deadlift', setsReps: '4 sets × 5 reps', rest: '150s', cue: 'Slack out of the bar, lats locked tight, push the floor away.' },
  { id: 'bk-2', muscle: 'Back', track: 'Home', name: 'Doorframe Inverted Row / Towel Row', setsReps: '4 sets × 12 reps', rest: '60s', cue: 'Pull chest toward anchor and pinch shoulder blades together.' },
  { id: 'bk-3', muscle: 'Back', track: 'Cardio', name: 'Kettlebell Swings EMOM', setsReps: '10 mins × 15 swings', rest: 'On the minute', cue: 'Snap hips explosively; arms act only as ropes.' },

  // Legs
  { id: 'lg-1', muscle: 'Legs', track: 'Full Body Heavy', name: 'High-Bar Back Squat', setsReps: '4 sets × 6–8 reps', rest: '150s', cue: 'Break at knees and hips together, hit full depth with upright chest.' },
  { id: 'lg-2', muscle: 'Legs', track: 'Home', name: 'Bulgarian Split Squats', setsReps: '3 sets × 12/leg', rest: '60s', cue: 'Rear foot elevated on sofa/chair; descend straight down.' },
  { id: 'lg-3', muscle: 'Legs', track: 'Cardio', name: 'Jump Squat & Walking Lunge Tabata', setsReps: '8 rounds × 20s', rest: '10s', cue: 'Land softly on mid-foot and keep knees tracking over toes.' },

  // Calf
  { id: 'cf-1', muscle: 'Calf', track: 'Full Body Heavy', name: 'Standing Smith Calf Raise', setsReps: '4 sets × 12–15 reps', rest: '60s', cue: 'Pause 2 seconds in full bottom stretch and 1 second at top peak.' },
  { id: 'cf-2', muscle: 'Calf', track: 'Home', name: 'Single-Leg Stair Calf Raises', setsReps: '4 sets × 18/side', rest: '45s', cue: 'Full range of motion off a step edge without bouncing.' },
  { id: 'cf-3', muscle: 'Calf', track: 'Cardio', name: 'Jump Rope Double-Bounce Sprint', setsReps: '5 rounds × 60s', rest: '30s', cue: 'Stay light on the balls of your feet with relaxed shoulders.' },

  // Glutes
  { id: 'gl-1', muscle: 'Glutes', track: 'Full Body Heavy', name: 'Barbell Hip Thrust', setsReps: '4 sets × 8–10 reps', rest: '120s', cue: 'Chin tucked, shins vertical at top, squeeze glutes hard for 1s.' },
  { id: 'gl-2', muscle: 'Glutes', track: 'Home', name: 'Single-Leg Glute Bridges', setsReps: '3 sets × 15/side', rest: '45s', cue: 'Drive through heel and avoid hyperextending lower back.' },
  { id: 'gl-3', muscle: 'Glutes', track: 'Cardio', name: 'Incline Treadmill Power Stride', setsReps: '15 mins @ 12% incline', rest: 'Steady', cue: 'Long deliberate strides without holding the side rails.' },

  // Abs
  { id: 'ab-1', muscle: 'Abs', track: 'Full Body Heavy', name: 'Hanging Leg Raises', setsReps: '4 sets × 12 reps', rest: '60s', cue: 'Curl pelvis upward toward ribs; avoid swinging momentum.' },
  { id: 'ab-2', muscle: 'Abs', track: 'Home', name: 'Hollow Body Hold + Dead Bug', setsReps: '3 sets × 40s', rest: '45s', cue: 'Press lower back flat into the mat throughout.' },
  { id: 'ab-3', muscle: 'Abs', track: 'Cardio', name: 'Mountain Climber Sprints', setsReps: '5 rounds × 35s', rest: '25s', cue: 'Keep hips level and drive knees rapidly toward chest.' },

  // Lats
  { id: 'lt-1', muscle: 'Lats', track: 'Full Body Heavy', name: 'Weighted Wide-Grip Pull-Ups', setsReps: '4 sets × 6–8 reps', rest: '120s', cue: 'Lead with chest and drive elbows down toward back pockets.' },
  { id: 'lt-2', muscle: 'Lats', track: 'Home', name: 'Floor Lat Pullovers (Dumbbell/Bag)', setsReps: '3 sets × 15 reps', rest: '60s', cue: 'Keep slight elbow bend and stretch lats overhead smoothly.' },
  { id: 'lt-3', muscle: 'Lats', track: 'Cardio', name: 'SkiErg / Shadow Rope Pulls', setsReps: '4 rounds × 45s', rest: '30s', cue: 'Hinge hips while snapping arms downward in rhythmic bursts.' },

  // Traps
  { id: 'tp-1', muscle: 'Traps', track: 'Full Body Heavy', name: 'Heavy Barbell Farmer Shrugs', setsReps: '4 sets × 10–12 reps', rest: '90s', cue: 'Elevate shoulders straight toward ears, hold 1.5s, lower under control.' },
  { id: 'tp-2', muscle: 'Traps', track: 'Home', name: 'Pike Shoulder Press + Y-Raises', setsReps: '3 sets × 12 reps', rest: '60s', cue: 'Focus on controlled upper-back elevation and scapular stability.' },
  { id: 'tp-3', muscle: 'Traps', track: 'Cardio', name: 'Heavy Farmer Carry Walks', setsReps: '4 sets × 40 meters', rest: '60s', cue: 'Tall posture, packed shoulders, brisk purposeful steps.' },
];
