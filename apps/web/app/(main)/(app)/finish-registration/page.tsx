import { FinishRegistrationView } from "@/features/auth/components/FinishRegistrationView";

type FinishRegistrationPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function FinishRegistrationPage({ searchParams }: FinishRegistrationPageProps) {
  const { next } = await searchParams;
  const returnTo = next?.startsWith("/") && !next.startsWith("//") ? next : "/home";
  return <FinishRegistrationView returnTo={returnTo} />;
}
