import { AdminHeader } from '@/components/admin/AdminHeader';
import { Chatbot } from '@/components/admin/Chatbot';

export default function AdminChatbotPage() {
  return (
    <>
      <AdminHeader title="Chat assistant">
        <p>
          Answers shoppers’ questions from the answers below, and from the products in stock right
          now. When it does not know, it gives your phone and Instagram and saves the question here.
        </p>
      </AdminHeader>
      <Chatbot />
    </>
  );
}
