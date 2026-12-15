'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { ArrowLeft, ShieldCheck, ShieldOff } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

const OPTIONS_EN = [
  { value: 'has-coverage', label: 'I already have coverage', icon: ShieldCheck, iconColor: 'text-fe-icon-positive' },
  { value: 'no-coverage', label: "I don't yet have any coverage", icon: ShieldOff, iconColor: 'text-fe-icon-attention' },
];
const OPTIONS_ES = [
  { value: 'has-coverage', label: 'Ya tengo cobertura', icon: ShieldCheck, iconColor: 'text-fe-icon-positive' },
  { value: 'no-coverage', label: 'Todavía no tengo cobertura', icon: ShieldOff, iconColor: 'text-fe-icon-attention' },
];

interface Props {
  value: string;
  onNext: (v: string) => void;
  onBack: () => void;
}

export default function StepInsuranceStage({ value, onNext, onBack }: Props) {
  const { locale } = useLocale();
  const OPTIONS = locale === 'es' ? OPTIONS_ES : OPTIONS_EN;
  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">
          {pick(locale, 'What stage are you at with life insurance?', '¿En qué etapa está con el seguro de vida?')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {OPTIONS.map(({ value: v, label, icon: Icon, iconColor }) => (
          <Button
            key={v}
            variant={value === v ? 'default' : 'outline'}
            className="h-16 text-lg gap-3 justify-start px-6 rounded-xl"
            onClick={() => onNext(v)}
          >
            <Icon className={`h-6 w-6 shrink-0 ${value === v ? '' : iconColor}`} />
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
