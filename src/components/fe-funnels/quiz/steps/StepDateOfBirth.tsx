'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
}

export default function StepDateOfBirth({ value, onNext, onBack }: Props) {
  const { locale } = useLocale();
  const currentYear = new Date().getFullYear();
  const minYear = currentYear - 80;
  const maxYear = currentYear - 50;

  // Generate years from youngest (50) to oldest (80)
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i);

  // Parse initial value if it's a full date string
  const initialYear = value ? new Date(value).getFullYear() : 0;
  const [selectedYear, setSelectedYear] = useState<number>(
    initialYear >= minYear && initialYear <= maxYear ? initialYear : 0
  );
  const [error, setError] = useState('');

  const handleSelect = (year: number) => {
    setSelectedYear(year);
    setError('');
    // Store as a date string (July 1 of that year as midpoint)
    onNext(`${year}-07-01`);
  };

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-2xl md:text-3xl">
          {pick(locale, 'What year were you born?', '¿En qué año nació?')}
        </CardTitle>
        <p className="text-fe-muted-foreground text-base mt-1">{pick(locale, 'Select your birth year', 'Seleccione su año de nacimiento')}</p>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        <div className="w-full max-w-sm grid grid-cols-4 gap-2">
          {years.map((year) => (
            <Button
              key={year}
              variant={selectedYear === year ? 'default' : 'outline'}
              className="h-12 text-base rounded-xl font-semibold"
              onClick={() => handleSelect(year)}
            >
              {year}
            </Button>
          ))}
        </div>

        {error && <p className="text-base text-fe-destructive">{error}</p>}

        <Button variant="ghost" className="w-full max-w-xs text-base" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> {pick(locale, 'Back', 'Atrás')}
        </Button>
      </CardContent>
    </Card>
  );
}
