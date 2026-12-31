import { ContactForm } from '@/components/admin/BatchTwo';
import { getRequestLocale } from '@/lib/locale-server';

export default async function ContactPage() {
  await getRequestLocale();
  return (
    <main className="container-content space-y-4 py-8">
      <h1 className="text-2xl font-bold text-deep">Contact us</h1>
      <p className="text-sm text-text-secondary">Send feedback, a question or a problem. Your message goes to the team only.</p>
      <ContactForm />
    </main>
  );
}
