'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { ArrowLeft, XCircle, CheckCircle2 } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
}

const OPTIONS_EN = [
  { value: 'Yes', label: 'Yes', icon: XCircle, iconClass: 'text-fe-icon-attention' },
  { value: 'No', label: 'No', icon: CheckCircle2, iconClass: 'text-fe-icon-positive' },
];
const OPTIONS_ES = [
  { value: 'Yes', label: 'Sí', icon: XCircle, iconClass: 'text-fe-icon-attention' },
  { value: 'No', label: 'No', icon: CheckCircle2, iconClass: 'text-fe-icon-positive' },
];

export default function StepSmoker({ value, onNext, onBack }: Props) {
  const { locale } = useLocale();
  const OPTIONS = locale === 'es' ? OPTIONS_ES : OPTIONS_EN;
  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">{pick(locale, 'Do you smoke?', '¿Fuma usted?')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {OPTIONS.map(({ value: v, label, icon: Icon, iconClass }) => (
          <Button
            key={label}
            variant={value === v ? 'default' : 'outline'}
            className="h-16 text-lg rounded-xl gap-3"
            onClick={() => onNext(v)}
          >
            <Icon className={`h-6 w-6 ${iconClass}`} />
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
