import * as Circuit from "./Circuit";
import * as Layout from "./Layout";
import { AglPhoto } from "./Photo";
import * as Systems from "./Systems";

/** Everything the lessons of the two airfield tracks use in MDX, by name. */
export const AGL_COMPONENTS = { AglPhoto, ...Circuit, ...Layout, ...Systems };
