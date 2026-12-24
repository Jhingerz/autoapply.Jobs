import { JobSourceAdapter } from "./types";
import { GreenhouseAdapter } from "./greenhouse";
import { LeverAdapter } from "./lever";
import { AshbyAdapter } from "./ashby";
import { WorkableAdapter } from "./workable";
import { HimalayasAdapter } from "./himalayas";
import { RemotiveAdapter } from "./remotive";
import { RemoteOkAdapter } from "./remoteok";
import { WeWorkRemotelyAdapter } from "./wwr";
import { createRestrictedBoardAdapter } from "./restrictedBoards";

const ADAPTERS: Record<string, JobSourceAdapter> = {
  greenhouse: GreenhouseAdapter, lever: LeverAdapter, ashby: AshbyAdapter, workable: WorkableAdapter,
  himalayas: HimalayasAdapter, remotive: RemotiveAdapter, remoteok: RemoteOkAdapter, wwr: WeWorkRemotelyAdapter,
  linkedin: createRestrictedBoardAdapter("linkedin", "https://www.linkedin.com/jobs/"),
  indeed: createRestrictedBoardAdapter("indeed", "https://www.indeed.com/"),
  naukri: createRestrictedBoardAdapter("naukri", "https://www.naukri.com/"),
  wellfound: createRestrictedBoardAdapter("wellfound", "https://wellfound.com/jobs"),
};
export function getSourceAdapter(key: string) { return ADAPTERS[key]; }
