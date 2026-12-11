import React from 'react';
import { BookOpen } from 'lucide-react';

export const RulesView: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <section className="bg-white border-2 border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#0f2942]" />
            <span>UK Pétanque Quick Rules</span>
          </h2>
          <p className="text-sm font-medium text-slate-600 mt-0.5">
            Piste-side summary based on Pétanque England and FIPJP regulations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <article className="p-4 rounded-xl bg-[#f7f8f4] border-2 border-slate-800 space-y-2">
            <h3 className="font-display text-xl font-extrabold text-[#0f2942]">
              1. Throwing Circle &amp; Feet
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm font-medium text-slate-800">
              <li>
                <strong>Circle size:</strong> 50 cm prefabricated hoop (or 35–50 cm drawn in gravel).
              </li>
              <li>
                <strong>Clearance:</strong> Must be &gt; 1 m from any obstacle and at least 1.5 m from another circle or jack in play.
              </li>
              <li>
                <strong>Foot faults:</strong> Both feet must stay flat inside the circle (not touching the rim) until your thrown boule lands.
              </li>
            </ul>
          </article>

          <article className="p-4 rounded-xl bg-[#f7f8f4] border-2 border-slate-800 space-y-2">
            <h3 className="font-display text-xl font-extrabold text-[#0f2942]">
              2. Throwing the Jack (Cochonnet)
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm font-medium text-slate-800">
              <li>
                <strong>Distance:</strong> <strong>6 m minimum to 10 m maximum</strong> from the inside front edge of the circle.
              </li>
              <li>
                <strong>Clearance:</strong> At least <strong>50 cm</strong> from any obstacle or end/dead-ball line (no minimum from side strings if inside).
              </li>
              <li>
                <strong>Visibility &amp; 1-Try Rule:</strong> Must be visible from the circle standing upright. Each team gets 1 throw; if invalid, opponents place it legally.
              </li>
            </ul>
          </article>

          <article className="p-4 rounded-xl bg-[#f7f8f4] border-2 border-slate-800 space-y-2">
            <h3 className="font-display text-xl font-extrabold text-[#0f2942]">
              3. Dead Jack During an End
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm font-medium text-slate-800">
              <li>
                <strong>Jack is dead if:</strong> It crosses an out-of-bounds line (even if it rebounds), moves under <strong>3 m</strong> or beyond <strong>20 m</strong>, floats in a puddle, becomes hidden from the circle, or is lost for 2 minutes.
              </li>
              <li>
                <strong>Both teams have boules left:</strong> End is <strong>void</strong> — re-thrown from the same circle.
              </li>
              <li>
                <strong>Only 1 team has boules left:</strong> That team scores <strong>1 point per unplayed boule</strong> they still hold.
              </li>
            </ul>
          </article>

          <article className="p-4 rounded-xl bg-[#f7f8f4] border-2 border-slate-800 space-y-2">
            <h3 className="font-display text-xl font-extrabold text-[#0f2942]">
              4. Terrain Etiquette &amp; Scoring
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm font-medium text-slate-800">
              <li>
                <strong>Game to 13:</strong> Singles &amp; Doubles = 3 boules each; Triples = 2 boules each.
              </li>
              <li>
                <strong>Clearing:</strong> You may fill <em>one</em> impact hole made by the previous boule before throwing, and clear inside your throwing circle (put stones back afterwards).
              </li>
              <li>
                <strong>13–0 &ldquo;Fanny&rdquo;:</strong> Lose 13–0 and club tradition says you owe the round at the bar.
              </li>
            </ul>
          </article>
        </div>
      </section>
    </div>
  );
};
