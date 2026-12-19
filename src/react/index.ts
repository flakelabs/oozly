import { createElement, type SVGProps } from "react";
import { connect, type Box, type Options } from "../engine/geometry.js";
export type OozlyPathProps = Omit<SVGProps<SVGPathElement>, "d"> & {
  first: Box;
  second: Box;
  options?: Options;
};
export function OozlyPath({
  first,
  second,
  options,
  ...props
}: OozlyPathProps) {
  return createElement("path", {
    ...props,
    d: connect(first, second, options),
  });
}
