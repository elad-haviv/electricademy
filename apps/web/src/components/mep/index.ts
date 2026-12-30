import * as Bms from "./Bms";
import * as Coordination from "./Coordination";
import * as Faults from "./Faults";
import * as Fire from "./Fire";
import * as Hvac from "./Hvac";
import * as Role from "./Role";
import { IntegrationSim } from "./IntegrationSim";

/** Everything the lessons of the MEP-supervision track use in MDX, by name. One file of drawings per pair of modules. */
export const MEP_COMPONENTS = { ...Role, ...Coordination, ...Hvac, ...Fire, ...Bms, ...Faults, IntegrationSim };
