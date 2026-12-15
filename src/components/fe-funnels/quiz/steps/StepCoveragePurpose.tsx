'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { Heart, Home, Cross } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

const OPTIONS_EN = [
  { value: 'family', label: 'Protect my family from funeral costs', icon: Heart, iconColor: 'text-fe-icon-attention' },
  { value: 'mortgage', label: 'Leave money for loved ones', icon: Home, iconColor: 'text-fe-icon-positive' },
  { value: 'end_of_life', label: 'Cover burial & final expenses', icon: Cross, iconColor: 'text-fe-icon-attention' },
];
const OPTIONS_ES = [
  { value: 'family', label: 'Proteger a mi familia de gastos funerarios', icon: Heart, iconColor: 'text-fe-icon-attention' },
  { value: 'mortgage', label: 'Dejar dinero para mis seres queridos', icon: Home, iconColor: 'text-fe-icon-positive' },
  { value: 'end_of_life', label: 'Cubrir entierro y gastos finales', icon: Cross, iconColor: 'text-fe-icon-attention' },
];

interface Props {
  value: string;
  onNext: (v: string) => void;
}

export default function StepCoveragePurpose({ value, onNext }: Props) {
  const { locale } = useLocale();
  const OPTIONS = locale === 'es' ? OPTIONS_ES : OPTIONS_EN;
  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">
          {pick(locale, 'What would you like coverage for?', '¿Para qué desea la cobertura?')}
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
      </CardContent>
    </Card>
  );
}
