import { AdminHeader } from '@/components/admin/AdminHeader';
import { ReviewList } from '@/components/admin/ReviewList';

export default function AdminReviewsPage() {
  return (
    <>
      <AdminHeader title="Reviews" />
      <ReviewList />
    </>
  );
}
