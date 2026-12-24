// //Website:	    Abbreviation:	Multiplier:
// // SkinsMonkey	SM	          1.45
// // CSFloat	    CSF	          1
// // LisSkins	    LIS	          1
// // Steam	      Steam	        1.333333333 //AFTER STEAM TAX
// // SkinSwap     SKS           1.4

// function getAllProfit(boughtFor=145.31, boughtFrom="CSF", soldTo="SkinSwap", charm="N/A", soldFor=296.48, charmSoldTo, charmSoldFor) {
//   boughtForCalc = getWebsitePrice(boughtFor, boughtFrom);
//   if (isNaN(boughtForCalc)) {
//     return "WHAT 1"
//   }
//   soldTo = String(soldTo).trim();
//   charm = String(charm).trim();
//   charmSoldTo = String(charmSoldTo).trim();
//   if (boughtForCalc) {
//     boughtForCalc = parseFloat(boughtForCalc);
//   }
//   if (soldFor) {
//     soldFor = parseFloat(soldFor);
//   }
//   if (charmSoldFor) {
//     charmSoldFor = parseFloat(charmSoldFor);
//   }

//   if (charm == "N/A") {
//     console.log(soldTo)
//     if (!isNaN(getAllProfitHelper(soldTo, soldFor) - boughtForCalc)) {
//       return getAllProfitHelper(soldTo, soldFor) - boughtForCalc
//     } else {
//       return "WHAT"
//     }
//   } else {
//     if (!isNaN(getAllProfitHelper(soldTo, soldFor) + getAllProfitHelper(charmSoldTo, charmSoldFor) - boughtForCalc)) {
//       return getAllProfitHelper(soldTo, soldFor) + getAllProfitHelper(charmSoldTo, charmSoldFor) - boughtForCalc
//     } else {
//       return "WHAT"
//     }
//   }
// }

// function getAllProfitHelper(soldTo, price) {
//   if (soldTo.indexOf("csfloat") > -1) {
//     return (price * .98)
//   } else if (!isNaN(soldTo)) {
//     return price
//   } else if (soldTo == "Steam") {
//     return (price * .75)
//   } else if (soldTo == "SkinsMonkey") {
//     return (price / 1.45)
//   } else if (soldTo == "SkinSwap") {
//     return (price / 1.4)
//   } else {
//     return "WHAT 1"
//   }
// }


// function getWebsitePrice(price, market) {
//   if (market == "CSF") {
//     return price
//   } else if (market == "LIS") {
//     return price
//   } else if (market == "Steam") {
//     return (price * .75)
//   } else if (market == "SKM") {
//     return (price / 1.45)
//   } else if (market == "SKS") {
//     return ((price * 0.985) / 1.4)
//   } else {
//     return "WHAT"
//   }
// }

// function SortProfit() {
//   removeFormulas();
//   var sheet = SpreadsheetApp.getActiveSheet();
//   var range = sheet.getRange("A2:K" + sheet.getLastRow());
//   range.sort([
//     { column: 10, ascending: false }, // J
//     { column: 6, ascending: true }, // F
//     { column: 9, ascending: true }, // I
//     { column: 5, ascending: true }, // E
//     { column: 8, ascending: true }, // H
//     { column: 2, ascending: false }  // B
//   ]);
// }

// function removeFormulas() {
//   var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
//   var columns = ["F", "I","J","K"]; // Columns to process

//   columns.forEach(function (col) {
//     var range = sheet.getRange(col + "1:" + col + sheet.getLastRow()); // Get all rows in the column
//     var values = range.getValues();
//     var formulas = range.getFormulas();

//     for (var i = 0; i < values.length; i++) {
//       if (formulas[i][0] && values[i][0] !== "") { 
//         range.getCell(i + 1, 1).setValue(values[i][0]); // Replace formula with static value
//       }
//     }
//   });
// }

// function transferStuffToAll() {
//   var ss = SpreadsheetApp.getActiveSpreadsheet();
//   var currentSheet = ss.getActiveSheet();
//   var allSheet = ss.getSheetByName("All");

//   var lastRow = currentSheet.getLastRow();

//   // Loop through rows starting at 2
//   for (var i = 2; i <= lastRow; i++) {
//     var a = currentSheet.getRange("A" + i).getValue();
//     var b = currentSheet.getRange("B" + i).getValue();
//     var c = currentSheet.getRange("C" + i).getValue();
//     var d = currentSheet.getRange("D" + i).getValue();
//     var g = currentSheet.getRange("G" + i).getValue();

//     // Stop if the whole row is empty
//     if (a === "" && b === "" && c === "" && d === "" && g === "") {
//       continue;
//     }

//     // Find next empty row in "All"
//     var pasteRow = allSheet.getLastRow() + 1;

//     // Write into All
//     allSheet.getRange("A" + pasteRow).setValue(a);
//     allSheet.getRange("B" + pasteRow).setValue(b);
//     allSheet.getRange("C" + pasteRow).setValue(c);
//     allSheet.getRange("D" + pasteRow).setValue(d);
//     allSheet.getRange("G" + pasteRow).setValue(g);
//   }
// }








