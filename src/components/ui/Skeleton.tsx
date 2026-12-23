import { clsx } from "clsx";

interface SkeletonProps {
    className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
    return (
        <div
            className={clsx("animate-pulse rounded-md bg-slate-700/50", className)}
        />
    );
}
