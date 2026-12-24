import ProfileCard from "@/components/ProfileCard";
import StreakCard from "@/components/StreakCard";
import RecentSolves from "@/components/RecentSolves";

export default function DashboardPage() {
  return (
    <main className="wrap">
      <ProfileCard />
      <section className="grid-2">
        <StreakCard />
        <RecentSolves />
      </section>
    </main>
  );
}
