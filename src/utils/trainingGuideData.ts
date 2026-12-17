export type MuscleGroup =
  | 'Core'
  | 'Chest'
  | 'Triceps'
  | 'Biceps'
  | 'Back'
  | 'Shoulders'
  | 'Legs'
  | 'Calf'
  | 'Glutes'
  | 'Abs'
  | 'Lats'
  | 'Traps';

export type TrainingTrack = 'Full Body Heavy' | 'Core & Stability' | 'Home' | 'Cardio';

export interface ExerciseGuide {
  id: string;
  muscle: MuscleGroup;
  targetPart: string;
  track: TrainingTrack;
  name: string;
  setsReps: string;
  rest: string;
  cue: string;
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Core',
  'Chest',
  'Triceps',
  'Biceps',
  'Back',
  'Shoulders',
  'Legs',
  'Calf',
  'Glutes',
  'Abs',
  'Lats',
  'Traps',
];

export const TRAINING_TRACKS: TrainingTrack[] = [
  'Core & Stability',
  'Full Body Heavy',
  'Home',
  'Cardio',
];

export const CORE_BODY_PARTS = [
  'Upper Abs (Rectus Abdominis)',
  'Lower Abs & Hip Flexors',
  'Obliques (Internal & External)',
  'Transverse Abdominis (Deep Core)',
  'Lower Back (Erector Spinae)',
] as const;

export const TRAINING_GUIDE_EXERCISES: ExerciseGuide[] = [
  // Core (Complete Core Body Parts across all tracks)
  { id: 'cr-1', muscle: 'Core', targetPart: 'Upper Abs (Rectus Abdominis)', track: 'Core & Stability', name: 'Cable Rope Crunch', setsReps: '4 sets × 15 reps', rest: '60s', cue: 'Lock hips still and curl ribcage down toward pelvis—feel upper abs compress.' },
  { id: 'cr-2', muscle: 'Core', targetPart: 'Lower Abs & Hip Flexors', track: 'Core & Stability', name: 'Hanging Straight-Leg Raise', setsReps: '4 sets × 12 reps', rest: '60s', cue: 'Control the descent; curl tailbone upward at the top to hit lower abs.' },
  { id: 'cr-3', muscle: 'Core', targetPart: 'Obliques (Internal & External)', track: 'Core & Stability', name: 'Cable Woodchoppers & Pallof Press', setsReps: '3 sets × 12/side', rest: '45s', cue: 'Rotate strictly through thoracic spine while bracing hips square.' },
  { id: 'cr-4', muscle: 'Core', targetPart: 'Transverse Abdominis (Deep Core)', track: 'Core & Stability', name: 'RKC Hardstyle Plank + Stomach Vacuums', setsReps: '4 sets × 40s', rest: '45s', cue: 'Pull elbows toward toes isometrically and tighten deep waist brace.' },
  { id: 'cr-5', muscle: 'Core', targetPart: 'Lower Back (Erector Spinae)', track: 'Core & Stability', name: '45° Back Extension + Bird-Dog Hold', setsReps: '3 sets × 15 reps', rest: '60s', cue: 'Hinge cleanly from hips and pause at neutral spine alignment.' },
  { id: 'cr-6', muscle: 'Core', targetPart: 'Full Core & Bracing', track: 'Full Body Heavy', name: 'Heavy Suitcase Carry + Ab Wheel Rollout', setsReps: '4 sets × 30m + 10 reps', rest: '90s', cue: 'Keep ribs stacked over pelvis and prevent side-lean under heavy dumbbell load.' },
  { id: 'cr-7', muscle: 'Core', targetPart: 'Upper, Lower Abs & Obliques', track: 'Home', name: 'Dead Bug + Bicycle Crunch + Side Plank', setsReps: '3 rounds × 45s each', rest: '45s', cue: 'Press lower back flat into the floor during every leg extension.' },
  { id: 'cr-8', muscle: 'Core', targetPart: 'Deep Core & Obliques', track: 'Cardio', name: 'Cross-Body Mountain Climbers + Bear Crawl', setsReps: '6 rounds × 30s', rest: '20s', cue: 'Drive knee toward opposite elbow at fast pace without bouncing hips.' },

  // Chest
  { id: 'ch-1', muscle: 'Chest', targetPart: 'Mid & Upper Pectorals', track: 'Full Body Heavy', name: 'Barbell Bench Press', setsReps: '4 sets × 6–8 reps', rest: '120s', cue: 'Retract shoulder blades, drive feet into the floor, touch mid-chest cleanly.' },
  { id: 'ch-2', muscle: 'Chest', targetPart: 'Upper & Lower Chest', track: 'Home', name: 'Incline & Decline Push-Up Superset', setsReps: '4 sets × 15 reps', rest: '60s', cue: 'Keep core braced in a rigid plank; lower chest to 2 cm above floor.' },
  { id: 'ch-3', muscle: 'Chest', targetPart: 'Explosive Pecs & Core', track: 'Cardio', name: 'Plyometric Clap Push-Ups', setsReps: '3 sets × 10 reps', rest: '45s', cue: 'Explode off the floor and absorb impact softly with bent elbows.' },
  { id: 'ch-4', muscle: 'Chest', targetPart: 'Chest + Anterior Core', track: 'Core & Stability', name: 'Single-Arm Dumbbell Floor Press', setsReps: '3 sets × 10/side', rest: '60s', cue: 'Brace obliques hard to resist torso rotation on the single-arm press.' },

  // Triceps
  { id: 'tr-1', muscle: 'Triceps', targetPart: 'Long & Lateral Head', track: 'Full Body Heavy', name: 'Weighted Parallel Bar Dips', setsReps: '4 sets × 8–10 reps', rest: '90s', cue: 'Stay upright to bias triceps; lower until upper arms hit parallel.' },
  { id: 'tr-2', muscle: 'Triceps', targetPart: 'Medial & Lateral Head', track: 'Home', name: 'Diamond Push-Ups', setsReps: '3 sets × 12–15 reps', rest: '60s', cue: 'Keep elbows tucked close to ribs throughout every rep.' },
  { id: 'tr-3', muscle: 'Triceps', targetPart: 'Triceps Endurance', track: 'Cardio', name: 'Battle Rope Slam + Dip Circuit', setsReps: '4 rounds × 30s', rest: '30s', cue: 'Fast alternating waves immediately followed by crisp bench dips.' },
  { id: 'tr-4', muscle: 'Triceps', targetPart: 'Triceps + Anti-Extension Core', track: 'Core & Stability', name: 'TRX / Ring Tricep Extensions', setsReps: '3 sets × 12 reps', rest: '60s', cue: 'Keep body locked like a plank while bending solely at the elbows.' },

  // Biceps
  { id: 'bi-1', muscle: 'Biceps', targetPart: 'Short & Long Head', track: 'Full Body Heavy', name: 'EZ-Bar Strict Preacher Curl', setsReps: '4 sets × 8–10 reps', rest: '90s', cue: 'Control the 3-second eccentric; zero torso swing.' },
  { id: 'bi-2', muscle: 'Biceps', targetPart: 'Brachialis & Biceps', track: 'Home', name: 'Backpack / Band Hammer Curls', setsReps: '3 sets × 15 reps', rest: '45s', cue: 'Keep palms neutral and squeeze peak contraction for 1 full second.' },
  { id: 'bi-3', muscle: 'Biceps', targetPart: 'Arm Pull Conditioning', track: 'Cardio', name: 'Rowing Machine Sprint Intervals', setsReps: '6 rounds × 250m', rest: '45s', cue: 'Drive legs first, finish with strong arm pull to sternum.' },
  { id: 'bi-4', muscle: 'Biceps', targetPart: 'Biceps + Standing Brace', track: 'Core & Stability', name: 'Tall-Kneeling Alternating Cable Curls', setsReps: '3 sets × 12/arm', rest: '60s', cue: 'Squeeze glutes and abs while kneeling so the lower back never arches.' },

  // Back
  { id: 'bk-1', muscle: 'Back', targetPart: 'Posterior Chain & Erectors', track: 'Full Body Heavy', name: 'Conventional Barbell Deadlift', setsReps: '4 sets × 5 reps', rest: '150s', cue: 'Slack out of the bar, lats locked tight, push the floor away.' },
  { id: 'bk-2', muscle: 'Back', targetPart: 'Rhomboids & Mid-Back', track: 'Home', name: 'Doorframe Inverted Row / Towel Row', setsReps: '4 sets × 12 reps', rest: '60s', cue: 'Pull chest toward anchor and pinch shoulder blades together.' },
  { id: 'bk-3', muscle: 'Back', targetPart: 'Lower Back & Glutes', track: 'Cardio', name: 'Kettlebell Swings EMOM', setsReps: '10 mins × 15 swings', rest: 'On the minute', cue: 'Snap hips explosively; arms act only as ropes.' },
  { id: 'bk-4', muscle: 'Back', targetPart: 'Lower Back & Deep Stabilizers', track: 'Core & Stability', name: 'Superman Prone Hold + Renegade Rows', setsReps: '3 sets × 10/side', rest: '60s', cue: 'Keep hips parallel to floor during every row in plank position.' },

  // Shoulders
  { id: 'sh-1', muscle: 'Shoulders', targetPart: 'Anterior & Medial Delts', track: 'Full Body Heavy', name: 'Standing Overhead Barbell Press', setsReps: '4 sets × 6–8 reps', rest: '120s', cue: 'Brace core and glutes tight; press vertically until ears align with arms.' },
  { id: 'sh-2', muscle: 'Shoulders', targetPart: 'Delts & Scapular Core', track: 'Core & Stability', name: 'Half-Kneeling Bottoms-Up Kettlebell Press', setsReps: '3 sets × 10/side', rest: '60s', cue: 'Stabilize wrist and ribcage vertically without leaning backward.' },
  { id: 'sh-3', muscle: 'Shoulders', targetPart: 'Front & Side Delts', track: 'Home', name: 'Pike Push-Ups + Lateral Band Raises', setsReps: '3 sets × 12 + 15 reps', rest: '60s', cue: 'Form an inverted V and lower forehead forward toward fingertips.' },
  { id: 'sh-4', muscle: 'Shoulders', targetPart: 'Shoulder Conditioning', track: 'Cardio', name: 'Dumbbell Thrusters Interval', setsReps: '5 rounds × 12 reps', rest: '45s', cue: 'Use squat leg drive cleanly into an overhead lockout.' },

  // Legs
  { id: 'lg-1', muscle: 'Legs', targetPart: 'Quads & Adductors', track: 'Full Body Heavy', name: 'High-Bar Back Squat', setsReps: '4 sets × 6–8 reps', rest: '150s', cue: 'Break at knees and hips together, hit full depth with upright chest.' },
  { id: 'lg-2', muscle: 'Legs', targetPart: 'Quads & Unilateral Balance', track: 'Home', name: 'Bulgarian Split Squats', setsReps: '3 sets × 12/leg', rest: '60s', cue: 'Rear foot elevated on sofa/chair; descend straight down.' },
  { id: 'lg-3', muscle: 'Legs', targetPart: 'Leg Power & Conditioning', track: 'Cardio', name: 'Jump Squat & Walking Lunge Tabata', setsReps: '8 rounds × 20s', rest: '10s', cue: 'Land softly on mid-foot and keep knees tracking over toes.' },
  { id: 'lg-4', muscle: 'Legs', targetPart: 'Quads + Anti-Rotation Core', track: 'Core & Stability', name: 'Goblet Squat with 3s Pause', setsReps: '4 sets × 8 reps', rest: '90s', cue: 'Hold deep bottom squat for 3 seconds with upright braced spine.' },

  // Calf
  { id: 'cf-1', muscle: 'Calf', targetPart: 'Gastrocnemius & Soleus', track: 'Full Body Heavy', name: 'Standing Smith Calf Raise', setsReps: '4 sets × 12–15 reps', rest: '60s', cue: 'Pause 2 seconds in full bottom stretch and 1 second at top peak.' },
  { id: 'cf-2', muscle: 'Calf', targetPart: 'Unilateral Calf', track: 'Home', name: 'Single-Leg Stair Calf Raises', setsReps: '4 sets × 18/side', rest: '45s', cue: 'Full range of motion off a step edge without bouncing.' },
  { id: 'cf-3', muscle: 'Calf', targetPart: 'Ankle Stiffness & Calves', track: 'Cardio', name: 'Jump Rope Double-Bounce Sprint', setsReps: '5 rounds × 60s', rest: '30s', cue: 'Stay light on the balls of your feet with relaxed shoulders.' },
  { id: 'cf-4', muscle: 'Calf', targetPart: 'Ankle & Balance Stability', track: 'Core & Stability', name: 'Single-Leg Barefoot Calf Balance Hold', setsReps: '3 sets × 30s/side', rest: '30s', cue: 'Lock knee straight and maintain tall hip stability.' },

  // Glutes
  { id: 'gl-1', muscle: 'Glutes', targetPart: 'Gluteus Maximus', track: 'Full Body Heavy', name: 'Barbell Hip Thrust', setsReps: '4 sets × 8–10 reps', rest: '120s', cue: 'Chin tucked, shins vertical at top, squeeze glutes hard for 1s.' },
  { id: 'gl-2', muscle: 'Glutes', targetPart: 'Glutes & Hamstrings', track: 'Home', name: 'Single-Leg Glute Bridges', setsReps: '3 sets × 15/side', rest: '45s', cue: 'Drive through heel and avoid hyperextending lower back.' },
  { id: 'gl-3', muscle: 'Glutes', targetPart: 'Glute Conditioning', track: 'Cardio', name: 'Incline Treadmill Power Stride', setsReps: '15 mins @ 12% incline', rest: 'Steady', cue: 'Long deliberate strides without holding the side rails.' },
  { id: 'gl-4', muscle: 'Glutes', targetPart: 'Glute Medius & Hip Stability', track: 'Core & Stability', name: 'Side Plank Clamshells', setsReps: '3 sets × 15/side', rest: '45s', cue: 'Elevate hips into side plank while rotating top knee smoothly.' },

  // Abs
  { id: 'ab-1', muscle: 'Abs', targetPart: 'Lower & Upper Abs', track: 'Full Body Heavy', name: 'Hanging Leg Raises', setsReps: '4 sets × 12 reps', rest: '60s', cue: 'Curl pelvis upward toward ribs; avoid swinging momentum.' },
  { id: 'ab-2', muscle: 'Abs', targetPart: 'Upper Abs & Deep Brace', track: 'Home', name: 'Hollow Body Hold + Dead Bug', setsReps: '3 sets × 40s', rest: '45s', cue: 'Press lower back flat into the mat throughout.' },
  { id: 'ab-3', muscle: 'Abs', targetPart: 'Abs & Cardio Burn', track: 'Cardio', name: 'Mountain Climber Sprints', setsReps: '5 rounds × 35s', rest: '25s', cue: 'Keep hips level and drive knees rapidly toward chest.' },
  { id: 'ab-4', muscle: 'Abs', targetPart: 'Six-Pack & Obliques', track: 'Core & Stability', name: 'Decline Weighted Sit-Up + Twist', setsReps: '4 sets × 12 reps', rest: '60s', cue: 'Lower slowly over 3 seconds to maximize abdominal tension.' },

  // Lats
  { id: 'lt-1', muscle: 'Lats', targetPart: 'Upper & Outer Lats', track: 'Full Body Heavy', name: 'Weighted Wide-Grip Pull-Ups', setsReps: '4 sets × 6–8 reps', rest: '120s', cue: 'Lead with chest and drive elbows down toward back pockets.' },
  { id: 'lt-2', muscle: 'Lats', targetPart: 'Lat Stretch & Width', track: 'Home', name: 'Floor Lat Pullovers (Dumbbell/Bag)', setsReps: '3 sets × 15 reps', rest: '60s', cue: 'Keep slight elbow bend and stretch lats overhead smoothly.' },
  { id: 'lt-3', muscle: 'Lats', targetPart: 'Lat Endurance', track: 'Cardio', name: 'SkiErg / Shadow Rope Pulls', setsReps: '4 rounds × 45s', rest: '30s', cue: 'Hinge hips while snapping arms downward in rhythmic bursts.' },
  { id: 'lt-4', muscle: 'Lats', targetPart: 'Lats + Core Anti-Extension', track: 'Core & Stability', name: 'Straight-Arm Cable Pulldown', setsReps: '3 sets × 14 reps', rest: '60s', cue: 'Engage abs first, then sweep bar cleanly toward thighs.' },

  // Traps
  { id: 'tp-1', muscle: 'Traps', targetPart: 'Upper Traps', track: 'Full Body Heavy', name: 'Heavy Barbell Farmer Shrugs', setsReps: '4 sets × 10–12 reps', rest: '90s', cue: 'Elevate shoulders straight toward ears, hold 1.5s, lower under control.' },
  { id: 'tp-2', muscle: 'Traps', targetPart: 'Lower & Mid Traps', track: 'Home', name: 'Pike Shoulder Press + Y-Raises', setsReps: '3 sets × 12 reps', rest: '60s', cue: 'Focus on controlled upper-back elevation and scapular stability.' },
  { id: 'tp-3', muscle: 'Traps', targetPart: 'Traps & Grip Carry', track: 'Cardio', name: 'Heavy Farmer Carry Walks', setsReps: '4 sets × 40 meters', rest: '60s', cue: 'Tall posture, packed shoulders, brisk purposeful steps.' },
  { id: 'tp-4', muscle: 'Traps', targetPart: 'Lower Traps & Posture', track: 'Core & Stability', name: 'Face Pulls + Prone Y-T-W', setsReps: '3 sets × 15 reps', rest: '45s', cue: 'Pull rope toward forehead with thumbs pointed backward.' },
];
