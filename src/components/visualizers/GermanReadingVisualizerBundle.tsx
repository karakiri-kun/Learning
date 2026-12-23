import { GermanSyntaxLab } from './GermanSyntaxLab';

interface GermanReadingVisualizerBundleProps {
  moduleId?: string;
}

export default function GermanReadingVisualizerBundle({
  moduleId,
}: GermanReadingVisualizerBundleProps) {
  return <GermanSyntaxLab moduleId={moduleId} />;
}
