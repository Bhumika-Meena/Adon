'use client';

import { useParams } from 'next/navigation';
import { LandingPageBuilder } from '@/components/event-builder/LandingPageBuilder';
import { OrganizationShell } from '@/components/layout/OrganizationShell';

export default function EventBuilderPage() {
  const params = useParams<{ eventId: string }>();
  return <OrganizationShell>{() => <LandingPageBuilder eventId={params.eventId} />}</OrganizationShell>;
}
