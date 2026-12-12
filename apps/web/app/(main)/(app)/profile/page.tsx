import { Container } from "@/components/layout/Container";
import { ProfileView } from "@/features/auth/components/ProfileView";

export default function ProfilePage() {
  return <Container className="px-4 py-8 sm:py-10"><ProfileView /></Container>;
}
