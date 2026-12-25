import { CustomSheet } from '@/components/admin/CustomSheet';

export default async function AdminCustomSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomSheet id={id} />;
}
