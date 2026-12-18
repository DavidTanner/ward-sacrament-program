// Builds the "Request your ward" Google Form. Run it once at script.google.com, signed in as the app's account,
// so that account owns the form and its answers. The questions match what /new needs and what the privacy
// policy says the form asks ("If you request a ward").
function createRequestForm() {
  const form = FormApp.create('Request a ward on sacrament.fyi')
    .setDescription(
      'Ask for your ward\'s sacrament meeting program page on sacrament.fyi. '
      + 'This is not an official site of The Church of Jesus Christ of Latter-day Saints. '
      + 'We confirm each request with the bishop before setting up the ward. '
      + 'We use your answers only for that, and delete them within 90 days. '
      + 'Privacy policy: https://sacrament.fyi/privacy',
    )
    .setConfirmationMessage('Thank you. We\'ll write to you after we\'ve confirmed the request with the bishop.')
    .setAllowResponseEdits(false)
    .setLimitOneResponsePerUser(false)
    .setCollectEmail(false)

  form.addSectionHeaderItem().setTitle('The ward')
  form.addTextItem().setTitle('Ward name').setHelpText('As it should appear on the program, such as Maple Hollow 1st Ward.').setRequired(true)
  form.addTextItem()
    .setTitle('The ward\'s page on local.churchofjesuschrist.org')
    .setHelpText('Find your ward on the Church\'s meetinghouse locator and copy the address of its page. Your ward\'s address on sacrament.fyi will match it.')
    .setRequired(true)
    .setValidation(FormApp.createTextValidation()
      .requireTextMatchesPattern('https://local\\.churchofjesuschrist\\.org/[a-z-]+/units/[a-z]{2}/[a-z0-9-]+/[a-z0-9-]+/?')
      .setHelpText('Paste the whole address, such as https://local.churchofjesuschrist.org/en/units/us/ut/maple-hollow-1st-ward')
      .build())
  form.addTextItem().setTitle('Unit number').setHelpText('Optional. It\'s on the ward\'s page and in Leader and Clerk Resources.')
  form.addTextItem().setTitle('Time zone').setHelpText('Such as Mountain Time, or America/Denver.').setRequired(true)
  form.addTextItem().setTitle('Language of the program').setHelpText('Such as English or Spanish.').setRequired(true)

  form.addSectionHeaderItem().setTitle('The bishop').setHelpText('We share the ward\'s files with the bishop\'s Google account. The bishop invites everyone else from the app.')
  form.addTextItem().setTitle('Bishop\'s name').setRequired(true)
  form.addTextItem()
    .setTitle('Bishop\'s Google account email')
    .setRequired(true)
    .setValidation(FormApp.createTextValidation().requireTextIsEmail().build())

  form.addSectionHeaderItem().setTitle('You')
  form.addTextItem().setTitle('Your name').setRequired(true)
  form.addTextItem()
    .setTitle('Your email')
    .setHelpText('So we can tell you when the ward is ready.')
    .setRequired(true)
    .setValidation(FormApp.createTextValidation().requireTextIsEmail().build())
  form.addTextItem().setTitle('Your calling').setHelpText('Such as bishop, executive secretary or ward clerk.')
  form.addParagraphTextItem().setTitle('Anything else we should know')

  Logger.log('Share this link on the homepage: %s', form.getPublishedUrl())
  Logger.log('Edit the form here: %s', form.getEditUrl())
}
