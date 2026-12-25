import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  Search,
  Wind,
  AlertCircle,
} from 'lucide-react';
import { WorkoutLog } from '../types/gym';
import {
  CORE_BODY_PARTS,
  EXERCISE_MODALITIES,
  ExerciseGuide,
  ExerciseModality,
  MUSCLE_GROUPS,
  MuscleGroup,
  TRAINING_GUIDE_EXERCISES,
  TRAINING_TRACKS,
  TrainingTrack,
} from '../utils/trainingGuideData';

const PAGE_SIZE = 6;

const MODALITY_LABELS: Record<ExerciseModality, string> = {
  gym: 'Gym',
  home: 'Home',
  calisthenics: 'Calisthenics',
  core: 'Core',
  cardio: 'Cardio',
};

interface ExerciseGuideSectionProps {
  workoutTrackerEnabled?: boolean;
  activeLogByExerciseId: Map<string, WorkoutLog>;
  busyExerciseId: string | null;
  onStartExercise: (exercise: ExerciseGuide) => void;
  onCompleteExercise: (log: WorkoutLog) => void;
}

export const ExerciseGuideSection: React.FC<ExerciseGuideSectionProps> = ({
  workoutTrackerEnabled,
  activeLogByExerciseId,
  busyExerciseId,
  onStartExercise,
  onCompleteExercise,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<'all' | TrainingTrack>('all');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>('Core');
  const [selectedModality, setSelectedModality] = useState<'all' | ExerciseModality>('all');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Reset pagination whenever filters change so best 6 always lead cleanly
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setExpandedId(null);
  }, [selectedTrack, selectedMuscle, selectedModality, search]);

  const countByMuscle = useMemo(() => {
    const map = new Map<MuscleGroup, number>();
    MUSCLE_GROUPS.forEach((m) => map.set(m, 0));
    TRAINING_GUIDE_EXERCISES.forEach((ex) => {
      if (selectedTrack !== 'all' && ex.track !== selectedTrack) return;
      if (selectedModality !== 'all' && ex.modality !== selectedModality) return;
      map.set(ex.muscle, (map.get(ex.muscle) ?? 0) + 1);
    });
    return map;
  }, [selectedTrack, selectedModality]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TRAINING_GUIDE_EXERCISES.filter((ex) => {
      if (ex.muscle !== selectedMuscle) return false;
      if (selectedTrack !== 'all' && ex.track !== selectedTrack) return false;
      if (selectedModality !== 'all' && ex.modality !== selectedModality) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.targetPart.toLowerCase().includes(q) ||
        ex.cue.toLowerCase().includes(q) ||
        MODALITY_LABELS[ex.modality].toLowerCase().includes(q)
      );
    }).sort((a, b) => a.priority - b.priority);
  }, [selectedMuscle, selectedTrack, selectedModality, search]);

  const visibleExercises = filteredExercises.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredExercises.length - visibleExercises.length);
  const canCollapse = visibleCount > PAGE_SIZE && filteredExercises.length > PAGE_SIZE;

  const showCoreAnatomy =
    selectedMuscle === 'Core' ||
    selectedMuscle === 'Abs' ||
    selectedTrack === 'Core & Stability';

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 print:hidden">
      {/* Header & Track Selector */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold">Workout &amp; Training Guide</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Top proven exercises across Gym, Home, Calisthenics, Core, and Cardio. Click any exercise to view step-by-step instructions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setSelectedTrack('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedTrack === 'all'
                ? 'bg-cyan-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Tracks
          </button>
          {TRAINING_TRACKS.map((track) => (
            <button
              key={track}
              type="button"
              onClick={() => setSelectedTrack(track)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedTrack === track
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {track}
            </button>
          ))}
        </div>
      </div>

      {/* 12 Body Parts Selector */}
      <div className="flex flex-wrap gap-1.5">
        {MUSCLE_GROUPS.map((m) => {
          const count = countByMuscle.get(m) ?? 0;
          const active = selectedMuscle === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => setSelectedMuscle(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-500 text-cyan-700 dark:text-cyan-300 font-semibold'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span>{m}</span>
              <span className="font-mono-num text-[11px] opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Search + Modality Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${selectedMuscle} exercises...`}
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
          {EXERCISE_MODALITIES.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => setSelectedModality(mod.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedModality === mod.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {mod.label}
            </button>
          ))}
        </div>
      </div>

      {/* Core Anatomy Reference Strip */}
      {showCoreAnatomy && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 mb-2">
            Core Body Parts Covered
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {CORE_BODY_PARTS.map((part) => (
              <div
                key={part}
                className="text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5"
              >
                {part}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="font-mono-num text-slate-800 dark:text-slate-200">{visibleExercises.length}</strong> of{' '}
          <strong className="font-mono-num text-slate-800 dark:text-slate-200">{filteredExercises.length}</strong> {selectedMuscle} exercise(s) · ranked best first
        </span>
      </div>

      {/* Exercise Cards Grid */}
      {filteredExercises.length === 0 ? (
        <div className="py-10 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No matching {selectedMuscle} exercises
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try switching to All Tracks or All Styles to see every available movement.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {visibleExercises.map((ex, idx) => {
              const isExpanded = expandedId === ex.id;
              const activeLog = activeLogByExerciseId.get(ex.id);
              const isBusy = busyExerciseId === ex.id;
              return (
                <div
                  key={ex.id}
                  onClick={() => setExpandedId((cur) => (cur === ex.id ? null : ex.id))}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedId((cur) => (cur === ex.id ? null : ex.id));
                    }
                  }}
                  aria-expanded={isExpanded}
                  className={`p-4 rounded-2xl border transition-colors cursor-pointer select-none ${
                    isExpanded
                      ? 'bg-white dark:bg-slate-900 border-cyan-500/80 dark:border-cyan-500/70'
                      : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono-num font-semibold text-cyan-700 dark:text-cyan-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{MODALITY_LABELS[ex.modality]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ex.difficulty}</span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">
                        {ex.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                        {ex.setsReps}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-cyan-600" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {ex.targetPart}
                    </span>
                    {' · '}
                    {ex.track} · Rest {ex.rest}
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-2">
                    {ex.cue}
                  </p>

                  {/* Click-to-Expand Step-by-Step Instructions */}
                  {isExpanded && (
                    <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-700/80 space-y-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white mb-2">
                          How to Perform (Step by Step)
                        </div>
                        <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          {ex.steps.map((step, sIdx) => (
                            <li key={sIdx} className="flex items-start gap-2 leading-relaxed">
                              <span className="font-mono-num font-bold text-cyan-700 dark:text-cyan-400 shrink-0">
                                {sIdx + 1}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 text-xs">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 mb-1">
                            <Wind className="w-3.5 h-3.5 text-cyan-600" />
                            <span>Breathing</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            {ex.breathing}
                          </p>
                        </div>
                        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-xs">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300 mb-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Avoid This Mistake</span>
                          </div>
                          <p className="text-amber-900/80 dark:text-amber-200/90 leading-relaxed">
                            {ex.commonMistake}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Footer Row: Expand Hint + Optional V2 Workout Timer Action */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {isExpanded ? 'Click card to hide steps' : 'Click for step-by-step instructions'}
                    </span>

                    {workoutTrackerEnabled && (
                      <div onClick={(e) => e.stopPropagation()}>
                        {activeLog ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onCompleteExercise(activeLog)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Complete</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onStartExercise(ex)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Start</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Show More / Show Less Pagination */}
          {(remainingCount > 0 || canCollapse) && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>
                    Show More ({Math.min(PAGE_SIZE, remainingCount)} of {remainingCount} remaining)
                  </span>
                </button>
              )}
              {canCollapse && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(PAGE_SIZE)}
                  className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ChevronUp className="w-4 h-4" />
                  <span>Show Less</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
