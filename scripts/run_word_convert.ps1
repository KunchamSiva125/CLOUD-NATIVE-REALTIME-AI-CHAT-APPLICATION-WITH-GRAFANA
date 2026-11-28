
    $htmlPath = "d:\Real Time Ai Chat Application\docs\CAPSTONE_FINAL_PROJECT_REPORT.html"
    $docxPath = "d:\Real Time Ai Chat Application\docs\CAPSTONE_FINAL_PROJECT_REPORT.docx"
    $docxNamedPath = "d:\Real Time Ai Chat Application\docs\2023-2027_BTech_CSE_C1R24_ChatMee_FinalReport.docx"

    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    try {
        Write-Host "Opening HTML in Microsoft Word..."
        $doc = $word.Documents.Open($htmlPath)

        Write-Host "Configuring A4 Geometry, Margins, and Footers..."
        # Page Setup according to KL University guidelines
        $doc.PageSetup.PaperSize = 7 # wdPaperA4
        $doc.PageSetup.LeftMargin = $word.MillimetersToPoints(38)   # 38 mm for binding
        $doc.PageSetup.RightMargin = $word.MillimetersToPoints(25)  # 25 mm
        $doc.PageSetup.TopMargin = $word.MillimetersToPoints(25)    # 25 mm
        $doc.PageSetup.BottomMargin = $word.MillimetersToPoints(25) # 25 mm

        # Add Page Numbers to Footer (Bottom Right)
        foreach ($section in $doc.Sections) {
            $footer = $section.Footers.Item(1) # wdHeaderFooterPrimary
            $footer.Range.ParagraphFormat.Alignment = 2 # Right aligned
            $footer.PageNumbers.Add(2, $false) | Out-Null
        }

        Write-Host "Saving native Word DOCX: $docxPath"
        $doc.SaveAs2($docxPath, 16) # wdFormatXMLDocument = 16

        Write-Host "Saving named release DOCX: $docxNamedPath"
        $doc.SaveAs2($docxNamedPath, 16)

        $doc.Close()
        Write-Host "DOCX generation completed successfully."
    }
    finally {
        $word.Quit()
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
        [System.GC]::Collect()
        [System.GC]::WaitForPendingFinalizers()
    }
    