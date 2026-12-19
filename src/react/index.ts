import { createElement, type SVGProps } from "react";
import { connect, type Box, type Options } from "../engine/geometry.js";
export type MeltPathProps = Omit<SVGProps<SVGPathElement>, "d"> & {
  first: Box;
  second: Box;
  options?: Options;
};
export function MeltPath({ first, second, options, ...props }: MeltPathProps) {
  return createElement("path", {
    ...props,
    d: connect(first, second, options),
  });
}
