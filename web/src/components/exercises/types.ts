export interface ExerciseResult {
  exerciseId: string;
  isCorrect: boolean;
  responseTimeMs: number;
  userAnswer: any;
  xpEarned: number;
}

export interface PlayerProps {
  exercise: any;
  blindSyntax?: boolean;
  timeLimitSec?: number | null;
  onResult: (r: ExerciseResult) => void;
  disabled?: boolean;
}
