"use strict";
// The systems in the catalogue: Shelf's id, and the name each source uses. Add a line to add a system.
//   also   more libretro lists that only help to name a patch's original
//   code   the letters of a serial that are the same in every region ("BPRE" and "BPRJ" are both FireRed)
//   not    titles whose serial copies another game's
//   same   releases sold under another title, where the serial can't tell: the title here -> the others
module.exports = {
  gba: { libretro: "Nintendo - Game Boy Advance", ra: "GBA", also: ["homebrew/Nintendo - Game Boy Advance"], code: [0, 3], not: ["Dark Empire", "GBA Movie Player - 2nd Version"] },
  snes: { libretro: "Nintendo - Super Nintendo Entertainment System", ra: "SNES", also: ["no-intro/Nintendo - Satellaview", "homebrew/Nintendo - Super Nintendo Entertainment System", "libretro-dats/Nintendo - Super Nintendo Entertainment System"],
    same: {
      "Super Mario World": ["Super Mario World - Super Mario Bros. 4"],
      "Final Fantasy III": ["Final Fantasy VI"],
      "Final Fantasy II": ["Final Fantasy IV"],
      "EarthBound": ["Mother 2 - Gyiyg no Gyakushuu"],
      "Legend of Zelda, The - A Link to the Past": ["Zelda no Densetsu - Kamigami no Triforce"],
    } },
  n64: { libretro: "Nintendo - Nintendo 64", ra: "N64", code: [0, 3] },
};
