Feature: Block Details
  As a Liquid network observer
  I want to retrieve detailed metadata for a block
  So that I can verify its identity and structure

  Scenario: Retrieve block details for the fixture block
    Given the Liquid API is available
    When I request block details for hash "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
    Then the block id should match the requested hash
    And the block height should be 3000009
    And the block should contain 3 transactions
    And the block timestamp should be a positive integer
    And the block size should be a positive number
    And the block weight should be a positive number
