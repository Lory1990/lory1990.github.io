import { expect, it } from "vitest"

import career from "./career"

// The route of the About page has a station for every role, modelled one by
// one (STATIONS in blender/build_voyage.py) and paired with the roles by
// position. A role added, removed or moved without its station would show
// the wrong scene without failing anywhere else.
it("lists the roles in the order of the stations of the 3D route", () => {
  expect(career.map((role) => role.company)).toEqual(
    ["TNB", "Azimut Marketplace", "Sula", "Fabrick", "Costa", "Delfi", "Navium"].map((name) =>
      expect.stringContaining(name)
    )
  )
})
