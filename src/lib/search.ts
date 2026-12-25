/** Matches Bengali names whatever the spacing, punctuation or Unicode composition. */
export const searchKey = (value: string) => value.normalize('NFC').toLocaleLowerCase().replace(/[\s.,:।\-–()\u200c\u200d]+/g, '')
