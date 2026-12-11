"use client";

import dynamic from "next/dynamic";

export default dynamic(() => import("@/components/projects/butter-v1/page"), { ssr: false });
