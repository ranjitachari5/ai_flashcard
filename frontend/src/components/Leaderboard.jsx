import { Trophy, Users } from "lucide-react";
import { Card } from "./ui/Card";
import { Badge } from "./ui/Badge";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from "./ui/Table";
import { EmptyState } from "./ui/EmptyState";

const RANK_LABELS = {
  1: { label: "Rank 1", tone: "accent" },
  2: { label: "Rank 2", tone: "neutral" },
  3: { label: "Rank 3", tone: "neutral" },
};

export function Leaderboard({ entries = [], highlightParticipantId = null }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No players yet"
        description="Share the room link so participants can join."
      />
    );
  }

  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-4">
      {/* Top 3 Podium */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((rank) => {
          const entry = topThree.find((e) => e.rank === rank);
          const meta = RANK_LABELS[rank];
          const isMe = entry && highlightParticipantId === entry.participant_id;

          return (
            <Card
              key={rank}
              className={`p-4 ${
                rank === 1 && entry
                  ? "border-accent/50 bg-accent-subtle/30"
                  : ""
              } ${isMe ? "ring-1 ring-accent" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone={meta.tone}>
                  {rank === 1 && <Trophy className="h-3 w-3" strokeWidth={1.5} />}
                  {meta.label}
                </Badge>
                {entry && (
                  <span className="font-mono text-[13px] font-semibold text-text tabular-nums">
                    {entry.score.toLocaleString()} pts
                  </span>
                )}
              </div>
              <p className="mt-2.5 truncate text-[14px] font-medium text-text">
                {entry ? entry.name : "—"}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-text-muted tabular-nums">
                {entry
                  ? `${entry.correct_count} correct · ${(entry.total_time_ms / 1000).toFixed(1)}s`
                  : "Waiting for player"}
              </p>
            </Card>
          );
        })}
      </div>

      {/* Full Ranked Table */}
      <Table>
        <TableHead>
          <tr>
            <TableHeaderCell className="w-16">Rank</TableHeaderCell>
            <TableHeaderCell>Player</TableHeaderCell>
            <TableHeaderCell className="w-24 text-right">Correct</TableHeaderCell>
            <TableHeaderCell className="hidden w-24 text-right sm:table-cell">Time</TableHeaderCell>
            <TableHeaderCell className="w-28 text-right">Score</TableHeaderCell>
          </tr>
        </TableHead>
        <TableBody>
          {entries.map((entry) => {
            const isMe = highlightParticipantId === entry.participant_id;
            return (
              <TableRow
                key={entry.participant_id}
                className={isMe ? "bg-accent-subtle/40" : ""}
              >
                <TableCell className="font-mono text-[12px] font-semibold text-text-muted tabular-nums">
                  #{entry.rank}
                </TableCell>
                <TableCell className="font-medium text-text">
                  {entry.name}
                  {isMe && (
                    <span className="ml-2 font-mono text-[11px] text-accent">(you)</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-[12px] text-text-muted tabular-nums">
                  {entry.correct_count}
                </TableCell>
                <TableCell className="hidden text-right font-mono text-[12px] text-text-muted tabular-nums sm:table-cell">
                  {(entry.total_time_ms / 1000).toFixed(1)}s
                </TableCell>
                <TableCell className="text-right font-mono text-[13px] font-semibold text-text tabular-nums">
                  {entry.score.toLocaleString()}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
