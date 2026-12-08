Feature: Transaction Confirmation Status
  As a Liquid network observer
  I want to check the confirmation status of a transaction
  So that I can verify it is included in the expected block

  Scenario: Fixture transaction is confirmed in the fixture block
    Given the Liquid API is available
    When I request the status of transaction "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
    Then the transaction should be confirmed
    And the confirmation block height should be 3000009
    And the confirmation block hash should be "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
