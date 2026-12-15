'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { ArrowLeft, DollarSign } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

const OPTIONS = [
  { value: '5000-15000', label: '$5,000 – $15,000' },
  { value: '15000-30000', label: '$15,000 – $30,000' },
  { value: '30000-50000', label: '$30,000 – $50,000' },
];

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
}

export default function StepCoverageAmount({ value, onNext, onBack }: Props) {
  const { locale } = useLocale();
  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">
          {pick(locale, 'How much coverage are you looking for?', '¿Cuánta cobertura está buscando?')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {OPTIONS.map(({ value: v, label }) => (
          <Button
            key={v}
            variant={value === v ? 'default' : 'outline'}
            className="h-16 text-lg gap-3 justify-start px-6 rounded-xl"
            onClick={() => onNext(v)}
          >
            <DollarSign className={`h-6 w-6 shrink-0 ${value === v ? '' : 'text-fe-icon-positive'}`} />
            {label}
          </Button>
        ))}
        <Button variant="ghost" className="mt-2" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> {pick(locale, 'Back', 'Atrás')}
        </Button>
      </CardContent>
    </Card>
  );
}
