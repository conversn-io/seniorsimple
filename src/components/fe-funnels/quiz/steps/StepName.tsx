'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/fe-funnels/ui/card';
import { Button } from '@/components/fe-funnels/ui/button';
import { Input } from '@/components/fe-funnels/ui/input';
import { Label } from '@/components/fe-funnels/ui/label';
import { ArrowLeft } from 'lucide-react';
import { useLocale, pick } from '@/components/fe-funnels/useLocale';

interface Props {
  firstName: string;
  lastName: string;
  onNext: (firstName: string, lastName: string) => void;
  onBack: () => void;
}

export default function StepName({ firstName: initFirst, lastName: initLast, onNext, onBack }: Props) {
  const [firstName, setFirstName] = useState(initFirst);
  const [lastName, setLastName] = useState(initLast);
  const [error, setError] = useState('');
  const { locale } = useLocale();

  const handleSubmit = () => {
    const f = firstName.trim();
    const l = lastName.trim();
    if (!f || !l) {
      setError(pick(locale, 'Please enter your first and last name', 'Ingrese su nombre y apellido'));
      return;
    }
    setError('');
    onNext(f, l);
  };

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl md:text-2xl">{pick(locale, "Almost done! What's your name?", '¡Casi listo! ¿Cuál es su nombre?')}</CardTitle>
        <p className="text-sm text-fe-muted-foreground mt-1">{pick(locale, 'So we can personalize your quote', 'Para personalizar su cotización')}</p>
      </CardHeader>
      <CardContent>
        <form autoComplete="on" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">{pick(locale, 'First Name', 'Nombre')}</Label>
            <Input
              id="firstName"
              name="firstName"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={pick(locale, 'First name', 'Nombre')}
              className="h-14 text-lg rounded-xl"
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">{pick(locale, 'Last Name', 'Apellido')}</Label>
            <Input
              id="lastName"
              name="lastName"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={pick(locale, 'Last name', 'Apellido')}
              className="h-14 text-lg rounded-xl"
            />
          </div>
          {error && <p className="text-sm text-fe-destructive">{error}</p>}

          <Button type="submit" variant="cta" className="w-full h-16 text-lg rounded-xl font-bold">
            {pick(locale, 'Continue', 'Continuar')}
          </Button>

          <Button type="button" variant="ghost" className="w-full" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-1" /> {pick(locale, 'Back', 'Atrás')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
