/* Готовые кадры снастей в покое: те же формы из shapes.ts, снятые заранее. 3D включается, только когда снасть крутится. */
import type {Kind} from "./shapes";
import devil from "./stills/devil.webp";
import popper from "./stills/popper.webp";
import wobbler from "./stills/wobbler.webp";
import balance from "./stills/balance.webp";
import spoon from "./stills/spoon.webp";
import spinner from "./stills/spinner.webp";
import jig from "./stills/jig.webp";
import soft from "./stills/soft.webp";
import sabiki from "./stills/sabiki.webp";
import hook from "./stills/hook.webp";
import sinker from "./stills/sinker.webp";
import trap from "./stills/trap.webp";
export const STILLS:Record<Kind,string>={devil,popper,wobbler,balance,spoon,spinner,jig,soft,sabiki,hook,sinker,trap};
