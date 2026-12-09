'use client';

import { useParams } from 'next/navigation';
import { DynamicFormBuilder } from '@/components/event-builder/DynamicFormBuilder';
import { OrganizationShell } from '@/components/layout/OrganizationShell';

export default function EventFormBuilderPage() {
  const params = useParams<{ eventId: string }>();
  return <OrganizationShell>{() => <DynamicFormBuilder eventId={params.eventId} />}</OrganizationShell>;
}
