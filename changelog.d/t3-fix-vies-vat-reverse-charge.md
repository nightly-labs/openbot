### Changed

- A buyer with an EU VAT ID now gives the company name and address in the billing form. Checkout then
  does not ask for the billing address again, so the country of the invoice stays the country of the
  VAT ID.

### Fixed

- Give reverse charge to an EU business buyer when the EU VIES service does not answer at the check of
  the VAT ID. Each checkout and Stripe's own check verify the ID again later. If the ID is not valid, the
  buyer goes back to Polish VAT. A VAT ID that VIES calls not valid is still refused.
