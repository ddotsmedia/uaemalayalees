import OwnerSignIn from '@/components/auth/OwnerSignIn';

// The token is read from the URL fragment (#t=...), which browsers do not send to the server or log.
export default function OwnerPage() {
  return (
    <main className="container-content max-w-md space-y-4 py-8">
      <OwnerSignIn />
    </main>
  );
}
