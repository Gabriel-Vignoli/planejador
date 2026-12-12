"use client";

import { Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { useEditor } from "@/components/editor/editor";
import { IconButton } from "@/components/ui/button";
import { Dot } from "@/components/ui/card";
import { CheckRow } from "@/components/ui/check";
import { useActions, useRows } from "@/lib/client/data";
import { colorVar } from "@/lib/colors";
import { duration, kilometers } from "@/lib/format";
import type { Rows, Workout } from "@/lib/types";

export const workoutName = (workout: Workout, types: Rows["workoutTypes"][]) =>
  workout.title ??
  types.find((type) => type.id === workout.typeId)?.name ??
  "Treino";

export function WorkoutRow({
  workout,
  children,
}: {
  workout: Workout;
  children?: ReactNode;
}) {
  const openEditor = useEditor();
  const { data: types = [] } = useRows("workoutTypes");
  const { edit } = useActions("workouts");
  const type = types.find((row) => row.id === workout.typeId);
  const name = workoutName(workout, types);
  const details = [
    workout.title && type?.name,
    workout.time,
    workout.minutes && duration(workout.minutes),
    workout.distanceMeters && kilometers(workout.distanceMeters),
  ].filter(Boolean);
  return (
    <CheckRow
      checked={workout.done}
      onChange={() => void edit(workout.id, { done: !workout.done })}
      title={name}
      lead={
        <span className="flex h-6 items-center">
          <Dot color={colorVar(type?.color)} />
        </span>
      }
      detail={
        <>
          {details.join(" · ")}
          {workout.note && (
            <p className="whitespace-pre-line">{workout.note}</p>
          )}
          {children}
        </>
      }
    >
      <IconButton
        label={`Editar ${name}`}
        icon={Pencil}
        size="sm"
        variant="quiet"
        onClick={() => openEditor({ resource: "workouts", row: workout })}
      />
    </CheckRow>
  );
}
