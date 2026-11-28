'use client';
import ParsonsOrder from './ParsonsOrder';
import SpotTheBug from './SpotTheBug';
import OutputBlitz from './OutputBlitz';
import FillBlank from './FillBlank';
import ArchitectureTradeoff from './ArchitectureTradeoff';
import type { PlayerProps } from './types';

export default function ExercisePlayer(props: PlayerProps) {
  const pattern = props.exercise?.pattern;
  switch (pattern) {
    case 'parsons_order': return <ParsonsOrder {...props} />;
    case 'spot_the_bug': return <SpotTheBug {...props} />;
    case 'output_blitz': return <OutputBlitz {...props} />;
    case 'fill_blank': return <FillBlank {...props} />;
    case 'architecture_tradeoff': return <ArchitectureTradeoff {...props} />;
    default:
      return (
        <div className="rounded-lg border border-coral/40 bg-coral/10 p-4 text-sm text-coral" role="alert">
          Unknown pattern: {String(pattern)}
        </div>
      );
  }
}