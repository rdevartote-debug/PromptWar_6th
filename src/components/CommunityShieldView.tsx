"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { CollectiveImpactCard } from "@/components/community/CollectiveImpactCard";
import { CommunityBriefGenerator } from "@/components/community/CommunityBriefGenerator";
import { NeighborhoodPledgesSection } from "@/components/community/NeighborhoodPledgesSection";
import {
  getCommunityPledgesServerSnapshot,
  loadCommunityPledges,
  saveCommunityPledges,
  subscribeToCommunityPledges,
} from "@/lib/community";
import type {
  AirQualityScenario,
  CommunityPledge,
  FamilyProfile,
} from "@/lib/types";

interface CommunityShieldViewProps {
  scenario: AirQualityScenario;
  familyProfile: FamilyProfile;
}

export function CommunityShieldView({
  scenario,
  familyProfile,
}: CommunityShieldViewProps) {
  const pledges = useSyncExternalStore(
    subscribeToCommunityPledges,
    loadCommunityPledges,
    getCommunityPledgesServerSnapshot
  );

  const [households, setHouseholds] = useState<number>(500);

  const handleToggleJoinPledge = useCallback(
    (id: string) => {
      const updated = pledges.map((p) => {
        if (p.id !== id) return p;
        const nextJoined = !p.joined;
        return {
          ...p,
          joined: nextJoined,
          participants: Math.max(0, p.participants + (nextJoined ? 1 : -1)),
        };
      });
      saveCommunityPledges(updated);
    },
    [pledges]
  );

  const handleCreatePledge = useCallback(
    (created: CommunityPledge) => {
      saveCommunityPledges([created, ...pledges]);
    },
    [pledges]
  );

  return (
    <section className="space-y-6">
      <CollectiveImpactCard
        scenario={scenario}
        households={households}
        onChangeHouseholds={setHouseholds}
      />

      <NeighborhoodPledgesSection
        scenario={scenario}
        pledges={pledges}
        onToggleJoin={handleToggleJoinPledge}
        onCreatePledge={handleCreatePledge}
      />

      <CommunityBriefGenerator
        scenario={scenario}
        familyProfile={familyProfile}
        households={households}
        pledges={pledges}
      />
    </section>
  );
}
