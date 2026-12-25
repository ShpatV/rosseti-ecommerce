import { CustomDetail } from '@/components/admin/CustomDetail';

export default async function AdminCustomRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomDetail id={id} />;
}
