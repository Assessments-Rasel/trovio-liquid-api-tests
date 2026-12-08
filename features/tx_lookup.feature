Feature: Transaction Lookup
  As a Liquid network observer
  I want to retrieve a transaction by its ID
  So that I can verify its structure and block membership

  Scenario: Retrieve the fixture confidential transaction
    Given the Liquid API is available
    When I request transaction "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
    Then the transaction txid should match the requested ID
    And the transaction should belong to the fixture block
    And the transaction inputs should be an array
    And the transaction outputs should be an array
    And the transaction size should be a positive number
