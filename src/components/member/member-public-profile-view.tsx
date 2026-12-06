import { TrustBadge } from "@/components/member/trust-badge";
import type { MemberPublicProfileDto } from "@/lib/trust/member-profile-service";

export function MemberPublicProfileView({
  profile,
}: {
  profile: MemberPublicProfileDto;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-neutral-900">
          {profile.displayName}
        </h1>
        <TrustBadge tier={profile.trustBadgeTier} showTooltip />
      </div>
      <p className="text-sm text-neutral-600">
        Member since {profile.memberSinceLabel}
      </p>
      {profile.isSelf ? (
        <p className="text-sm text-neutral-500">
          This is your profile. Update your details in settings.
        </p>
      ) : null}
    </div>
  );
}