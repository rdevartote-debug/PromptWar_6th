"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { PLEDGE_CATEGORIES } from "@/lib/constants";
import type {
  AirQualityScenario,
  CommunityPledge,
  PledgeCategory,
} from "@/lib/types";

interface CreatePledgeFormProps {
  scenario: AirQualityScenario;
  onCancel: () => void;
  onCreate: (pledge: CommunityPledge) => void;
}

let pledgeSeq = 0;

function resolvePledgeCategory(value: string): PledgeCategory {
  const found = PLEDGE_CATEGORIES.find((cat) => cat === value);
  return found ?? "Mobility & Carpool";
}

export function CreatePledgeForm({
  scenario,
  onCancel,
  onCreate,
}: CreatePledgeFormProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<PledgeCategory>("Mobility & Carpool");
  const [newNeighborhood, setNewNeighborhood] = useState("");
  const [newImpactTag, setNewImpactTag] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const titleInvalid = submitted && newTitle.trim().length === 0;
  const descInvalid = submitted && newDescription.trim().length === 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    const title = newTitle.trim();
    const description = newDescription.trim();
    if (!title || !description) return;

    pledgeSeq += 1;
    const created: CommunityPledge = {
      id: `custom-pledge-${pledgeSeq}-${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 20)}`,
      title,
      category: newCategory,
      neighborhood: newNeighborhood.trim() || scenario.shortLabel,
      description,
      participants: 1,
      joined: true,
      impactTag: newImpactTag.trim() || "Local community smog reduction",
      personalHealthImpact:
        "Reduces the amount of winter smoke and dust families breathe around your block.",
      environmentalImpact:
        newImpactTag.trim() ||
        "Cuts neighborhood vehicle exhaust, burning smoke, or airborne road dust.",
      isCustom: true,
    };

    onCreate(created);
  }

  return (
    <motion.form
      noValidate
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.2 }}
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="pledge-title"
            className="block text-[11px] font-semibold text-slate-700 mb-1"
          >
            Initiative Title *
          </label>
          <input
            id="pledge-title"
            type="text"
            required
            maxLength={120}
            aria-invalid={titleInvalid}
            aria-describedby={titleInvalid ? "pledge-title-error" : undefined}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g., Gate-2 No-Idling School Zone"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
          {titleInvalid && (
            <p id="pledge-title-error" className="mt-1 text-[11px] text-rose-700">
              Please enter an initiative title.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="pledge-category"
            className="block text-[11px] font-semibold text-slate-700 mb-1"
          >
            Category
          </label>
          <select
            id="pledge-category"
            value={newCategory}
            onChange={(e) =>
              setNewCategory(resolvePledgeCategory(e.target.value))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {PLEDGE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="pledge-neighborhood"
            className="block text-[11px] font-semibold text-slate-700 mb-1"
          >
            Block / School / RWA Location
          </label>
          <input
            id="pledge-neighborhood"
            type="text"
            value={newNeighborhood}
            onChange={(e) => setNewNeighborhood(e.target.value)}
            placeholder={`e.g., Block B Park (${scenario.shortLabel})`}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="pledge-impact"
            className="block text-[11px] font-semibold text-slate-700 mb-1"
          >
            Expected Local Benefit
          </label>
          <input
            id="pledge-impact"
            type="text"
            value={newImpactTag}
            onChange={(e) => setNewImpactTag(e.target.value)}
            placeholder="e.g., Cuts morning gate exhaust"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="pledge-desc"
          className="block text-[11px] font-semibold text-slate-700 mb-1"
        >
          Action Steps for Neighbors *
        </label>
        <textarea
          id="pledge-desc"
          required
          rows={2}
          aria-invalid={descInvalid}
          aria-describedby={descInvalid ? "pledge-desc-error" : undefined}
          value={newDescription}
          onChange={(e) => setNewDescription(e.target.value)}
          placeholder="Describe what participating families commit to do..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
        />
        {descInvalid && (
          <p id="pledge-desc-error" className="mt-1 text-[11px] text-rose-700">
            Please describe the action steps for neighbors.
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Publish Pledge</span>
        </button>
      </div>
    </motion.form>
  );
}
